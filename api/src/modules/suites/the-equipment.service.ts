import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { thisSuiteIsOff } from './a-suite-that-is-off-says-what-to-do';
import { PrismaService } from '../prisma/prisma.service';
import { thePersonNamed } from '../assistant/a-suite-switched-by-talking';
import type { AnEquipmentChange, AnEquipmentChangeDone } from './the-equipment-said';

/** The words the server says when it refuses, in plain full sentences. */
export const EQUIPMENT_REFUSED = {
  notOn: thisSuiteIsOff('The equipment suite'),
  onlyAnAdmin: 'Only an admin, or the person who looks after equipment, can open this board.',
  /** Said to somebody who may not add to or change the list. Reading and changing are different sentences (request 181 item 5). */
  onlyAnAdminChanges: 'Only an admin, or the person who looks after equipment, can change this list.',
  notInIt: 'Only people in this organisation can update equipment here.',
  notFound: 'That item was not found.',
  badName: 'Give the item a name.',
  alreadyThere: 'There is already an item with that name.',
  badHolder: 'Choose somebody in your staff directory, or nobody.',
};

export interface Reader { userId: string; organizationId: string }

export interface EquipmentBoard {
  items: { id: string; name: string; holderId: string | null; holder: string | null; condition: string | null }[];
  /** Who may have an item: the staff directory, by name only. */
  people: { id: string; name: string }[];
}

type Person = { externalId: string; displayName: string | null; givenName: string | null; familyName: string | null };
type Change = { holderId?: string | null; condition?: string | null };

/**
 * EQUIPMENT (E10, #/suite/equipment, U.17). Kept by the admins and by whoever they named as the one who looks after equipment (the suite's
 * "keeper"), who need not be an admin (the 19 December demo recording, issue 14: the office manager was named and then refused her own list).
 * Anybody else is refused the board and every change, whatever the screen shows, and nobody reads it while the suite is off.
 *
 * Each item has a name, who has it and how it is. The office's supplies, counted by how many there are and where they are kept, are the stock
 * list's, a suite of its own (the-stock.service.ts; the 19 December demo run, issue 12). Nothing here says anything about how anybody works,
 * and nothing reaches a check-in or its report.
 */
@Injectable()
export class EquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  async board(reader: Reader): Promise<EquipmentBoard> {
    await this.suiteOn(reader.organizationId);
    await this.admitKeeper(reader);
    return this.read(reader.organizationId);
  }

  async add(reader: Reader, input: { name?: unknown } & Change): Promise<EquipmentBoard> {
    await this.suiteOn(reader.organizationId);
    await this.admitKeeper(reader, true);
    const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ').slice(0, 120) : '';
    if (!name) throw new BadRequestException(EQUIPMENT_REFUSED.badName);
    const org = reader.organizationId;
    if (await this.prisma.equipmentItem.findUnique({ where: { organizationId_name: { organizationId: org, name } }, select: { id: true } })) {
      throw new BadRequestException(EQUIPMENT_REFUSED.alreadyThere);
    }
    const data = await this.checked(org, input);
    await this.prisma.equipmentItem.create({ data: { organizationId: org, name, holderExternalId: data.holderExternalId ?? null, condition: data.condition ?? null, updatedById: reader.userId } });
    return this.read(org);
  }

  async change(reader: Reader, id: string, input: Change): Promise<EquipmentBoard> {
    await this.suiteOn(reader.organizationId);
    await this.admitKeeper(reader, true);
    const item = await this.prisma.equipmentItem.findUnique({ where: { id }, select: { id: true, organizationId: true } });
    if (!item || item.organizationId !== reader.organizationId) throw new NotFoundException(EQUIPMENT_REFUSED.notFound);
    const data = await this.checked(reader.organizationId, input);
    await this.prisma.equipmentItem.update({ where: { id }, data: { ...data, updatedById: reader.userId } });
    return this.read(reader.organizationId);
  }

  /**
   * An update somebody told Groundwork, once they have confirmed it (request 29). Any person in the
   * organisation, never a guest; only an item that exists, found by its name. Returns who has it now,
   * so the engine can say "Updated: Laptop 07 is with Faith Kerubo."
   */
  async record(organizationId: string, userId: string, input: { item: string } & Change) {
    await this.suiteOn(organizationId);
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } });
    if (!m?.role || m.role === 'GUEST') throw new ForbiddenException(EQUIPMENT_REFUSED.notInIt);
    const name = (input.item ?? '').trim().replace(/\s+/g, ' ');
    const item = await this.prisma.equipmentItem.findFirst({ where: { organizationId, name: { equals: name, mode: 'insensitive' } }, select: { id: true, name: true } });
    if (!item) throw new NotFoundException(EQUIPMENT_REFUSED.notFound);
    const data = await this.checked(organizationId, input);
    await this.prisma.equipmentItem.update({ where: { id: item.id }, data: { ...data, updatedById: userId } });
    const board = await this.read(organizationId);
    const now = board.items.find((i) => i.id === item.id)!;
    return { item: now.name, holder: now.holder, condition: now.condition };
  }

  /**
   * Every thing one message put on the list or changed on it, each through `add` and `change`, the two writers the board uses. A second thing with
   * a name already taken is numbered, because an office has more than one Dell laptop. Somebody it cannot place is said, and never guessed.
   */
  async applyEquipment(reader: Reader, changes: AnEquipmentChange[], board: EquipmentBoard): Promise<AnEquipmentChangeDone[]> {
    const done: AnEquipmentChangeDone[] = [];
    const taken = new Set(board.items.map((i) => i.name.toLowerCase()));
    for (const c of changes) {
      const found = c.holder ? thePersonNamed(c.holder, board.people) : null;
      const placed = found && 'id' in found ? found : null;
      const input: Change = { ...(c.holder === null ? { holderId: null } : placed ? { holderId: placed.id } : {}), ...(c.condition ? { condition: c.condition } : {}) };
      const notPlaced = c.holder && !placed ? { holder: c.holder, several: found && 'several' in found ? found.several : null } : null;
      let name = c.name;
      for (let n = 2; !c.id && taken.has(name.toLowerCase()); n += 1) name = `${c.name} ${n}`;
      if (c.id && Object.keys(input).length) await this.change(reader, c.id, input);
      else if (!c.id) await this.add(reader, { name, ...input });
      taken.add(name.toLowerCase());
      done.push({ name, isNew: !c.id, notPlaced, holder: null, condition: c.condition ?? null });
    }
    const now = await this.read(reader.organizationId);
    return done.map((d) => ({ ...d, holder: now.items.find((i) => i.name.toLowerCase() === d.name.toLowerCase())?.holder ?? null }));
  }

  async isOn(organizationId: string): Promise<boolean> {
    return this.suiteOn(organizationId).then(() => true, () => false);
  }

  /** The name of whoever looks after equipment, to tell somebody else whom to ask; null when only the admins do. */
  async keeperNamed(organizationId: string): Promise<string | null> {
    const id = await this.keeperOf(organizationId);
    const u = id ? await this.prisma.user.findUnique({ where: { id }, select: { firstName: true, lastName: true } }).catch(() => null) : null;
    return [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim() || null;
  }

  // ---------------------------------------------------------------------------------------------

  private async checked(organizationId: string, input: Change): Promise<{ holderExternalId?: string | null; condition?: string | null }> {
    const out: { holderExternalId?: string | null; condition?: string | null } = {};
    if (input.holderId !== undefined) {
      if (input.holderId !== null) {
        const p = typeof input.holderId === 'string'
          ? await this.prisma.person.findFirst({ where: { organizationId, externalId: input.holderId, active: true }, select: { externalId: true } })
          : null;
        if (!p) throw new BadRequestException(EQUIPMENT_REFUSED.badHolder);
      }
      out.holderExternalId = input.holderId;
    }
    if (input.condition !== undefined) {
      out.condition = typeof input.condition === 'string' ? input.condition.trim().slice(0, 300) || null : null;
    }
    return out;
  }

  private async read(organizationId: string): Promise<EquipmentBoard> {
    const [items, people] = await Promise.all([
      this.prisma.equipmentItem.findMany({ where: { organizationId }, select: { id: true, name: true, holderExternalId: true, condition: true }, orderBy: { name: 'asc' } }),
      this.prisma.person.findMany({ where: { organizationId, active: true }, select: { externalId: true, displayName: true, givenName: true, familyName: true } }) as Promise<Person[]>,
    ]);
    const nameOf = new Map(people.map((p) => [p.externalId, this.nameOf(p)]));
    return {
      items: items.map((i) => ({
        id: i.id, name: i.name,
        holderId: i.holderExternalId && nameOf.get(i.holderExternalId) ? i.holderExternalId : null,
        holder: (i.holderExternalId && nameOf.get(i.holderExternalId)) || null,
        condition: i.condition?.trim() || null,
      })),
      people: people.map((p) => ({ id: p.externalId, name: this.nameOf(p) })).filter((p) => p.name).sort((a, b) => a.name.localeCompare(b.name)),
    };
  }

  /** Whoever the admin named as the one who looks after equipment: their sign-in, or null. */
  private async keeperOf(organizationId: string): Promise<string | null> {
    const suite = await this.prisma.organizationSuite.findUnique({ where: { organizationId_suite: { organizationId, suite: 'equipment' } }, select: { answers: true } }).catch(() => null);
    const id = (suite?.answers as Record<string, unknown> | undefined)?.keeper;
    return typeof id === 'string' ? id : null;
  }

  /** Whether this person keeps the list: an admin here, or the named keeper. Never a guest. */
  async mayKeep(organizationId: string, userId: string | null): Promise<boolean> {
    if (!userId) return false;
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
    if (!m?.role || m.role === 'GUEST') return false;
    return m.role === 'ADMIN' || (await this.keeperOf(organizationId)) === userId;
  }

  private async suiteOn(organizationId: string): Promise<void> {
    const suite = await this.prisma.organizationSuite.findUnique({
      where: { organizationId_suite: { organizationId, suite: 'equipment' } },
      select: { isOn: true },
    });
    if (!suite?.isOn) throw new NotFoundException(EQUIPMENT_REFUSED.notOn);
  }

  private async admitKeeper(reader: Reader, toChange = false): Promise<void> {
    if (!(await this.mayKeep(reader.organizationId, reader.userId))) throw new ForbiddenException(toChange ? EQUIPMENT_REFUSED.onlyAnAdminChanges : EQUIPMENT_REFUSED.onlyAnAdmin);
  }

  private nameOf(p: Person): string {
    return p.displayName?.trim() || [p.givenName, p.familyName].filter(Boolean).join(' ').trim();
  }
}
