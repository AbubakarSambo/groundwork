import { theLinesOf } from '../email/a-mail-as-it-is-read-for-specs';
import { AForwardFromATeamMemberService } from './a-forward-from-a-team-member.service';
import { acceptTheInvitationsWaiting } from '../people/who-this-is';

/**
 * ONE ORGANISATION'S RECORD, AND MAIL TO ITS ASSISTANT, so a spec can read what each person is sent back word for word. The record is rows in
 * memory, read with the same filters the database would apply, so the one lookup of who a person is (people/who-this-is.ts) runs as it is.
 * Accepting an invitation is the shared rule, run for real; only the invitation's own accept is played here (it links the row to the sign-in).
 * Test-only; nothing in the product imports it.
 */
type Row = Record<string, any>;

const OPS = ['equals', 'in', 'notIn', 'not', 'startsWith', 'endsWith', 'mode', 'lte', 'gte'];
function holds(value: any, cond: any): boolean {
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date || typeof cond !== 'object') return value === cond;
  if (Object.keys(cond).some((k) => OPS.includes(k))) {
    const ci = cond.mode === 'insensitive';
    const n = (x: any) => (ci && typeof x === 'string' ? x.toLowerCase() : x);
    if ('equals' in cond && n(value) !== n(cond.equals)) return false;
    if ('in' in cond && !cond.in.map(n).includes(n(value))) return false;
    if ('notIn' in cond && cond.notIn.includes(value)) return false;
    if ('not' in cond && (cond.not === null ? value === null || value === undefined : value === cond.not || value === null || value === undefined)) return false;
    if ('endsWith' in cond && !String(n(value) ?? '').endsWith(n(cond.endsWith))) return false;
    if ('startsWith' in cond && !String(n(value) ?? '').startsWith(n(cond.startsWith))) return false;
    return true;
  }
  return value !== null && value !== undefined && matches(value, cond);
}
export function matches(row: Row, where: Row | undefined): boolean {
  return Object.entries(where ?? {}).every(([k, v]) => {
    if (k === 'OR') return (v as Row[]).some((w) => matches(row, w));
    if (k === 'AND') return (v as Row[]).every((w) => matches(row, w));
    return v === undefined || holds(row[k], v);
  });
}

export interface AWorld {
  org: { id: string; name: string; slug: string };
  people?: Row[];
  users?: Row[];
  /** Check-ins: id, label, brief, lead (a user id), and who is on each (address, sign-in once in, an invitation token while waiting). */
  checkIns: { id: string; label: string; brief?: string | null; lead: string; status?: string; on: { participantId: string; email: string; userId?: string | null; inviteToken?: string | null; invitedAt?: Date | null }[] }[];
  /** What the one reading says about mail from somebody nobody added: the check-in it fits. */
  placeOutsideMailIn?: string | null;
  /**
   * Each person's sessions, when a spec needs them as the record keeps them: open only from their own day, opened by what is sent, and
   * finished by the clock. Without them, each person has one session, always under way.
   */
  sessions?: { id: string; participantId: string; sessionNumber: number; status: string; availableFrom?: Date | null }[];
  /** What the check-in says back about a file it was sent. */
  readBack?: string;
  /** The work items on the check-ins (groundId, id, name, kind, stage, fields), which the risk writer reads and keeps its risks on. */
  items?: Row[];
  /** The model, a stand-in: given the prompt, what it is handed and the schema, it answers. Absent, there is no model. */
  model?: (system: string, content: string, schema: any) => any;
}

export function aWorldForMail(w: AWorld) {
  const people = [...(w.people ?? [])];
  const users = [...(w.users ?? [])];
  const items = [...(w.items ?? [])];
  const documents_: Row[] = [];
  const asked: { system: string; content: string; schema: any }[] = [];
  const grounds = w.checkIns.map((g) => ({ id: g.id, organizationId: w.org.id, label: g.label, brief: g.brief ?? null, initiatorId: g.lead, status: g.status ?? 'ACTIVE', createdAt: new Date() }));
  const participants: Row[] = w.checkIns.flatMap((g, gi) => g.on.map((p, i) => ({
    id: p.participantId, groundId: g.id, email: p.email.toLowerCase(), userId: p.userId ?? null, inviteToken: p.inviteToken ?? null, leftAt: null,
    /* A row with an invitation link was sent its invitation, as on the database (invitedAt is what says one went). */
    invitedAt: p.invitedAt !== undefined ? p.invitedAt : p.inviteToken ? new Date('2026-11-01') : null,
    createdAt: new Date(2026, 0, 1 + gi, i), nameGiven: null, acceptedAt: p.userId ? new Date() : null, ground: grounds[gi],
  })));
  const forwards: Row[] = [];
  const uploads: Row[] = [];
  const sent: { to: string; subject: string; text: string }[] = [];
  const answers: { checkInId: string; userId: string; words: string }[] = [];
  const accepted: string[] = [];
  /* The sessions a file was read back in. */
  const readBacks: string[] = [];
  /* The clock the record is written by, moved by the spec (`w.at`). */
  const clock = { now: new Date('2026-11-09T08:00:00Z') };
  const sessions: Row[] = (w.sessions ?? []).map((x) => ({ ...x, availableFrom: x.availableFrom ?? null, startedAt: null, groundId: participants.find((p) => p.id === x.participantId)?.groundId }));
  /* What each person said in each session, with the moment it was said, whichever door it came by. */
  const turns: { checkInId: string; role: string; content: string; createdAt: Date }[] = [];
  /* The open session of a check-in, one per person who is in it. */
  const sessionOf = (p: Row) => `ci-${p.groundId}-${p.id}`;

  const prisma: any = {
    organization: { findUnique: async ({ where }: any) => (where.slug === w.org.slug ? w.org : null) },
    person: {
      findMany: async ({ where }: any) => people.filter((p) => matches(p, where)),
      findFirst: async ({ where }: any) => people.find((p) => matches(p, where)) ?? null,
      updateMany: async ({ where, data }: any) => { const rows = people.filter((p) => matches(p, where)); rows.forEach((r) => Object.assign(r, data)); return { count: rows.length }; },
    },
    user: {
      findMany: async ({ where }: any) => users.filter((u) => matches(u, where)),
      findFirst: async ({ where }: any) => users.find((u) => matches(u, where)) ?? null,
      findUnique: async ({ where }: any) => users.find((u) => matches(u, where)) ?? null,
      updateMany: async () => ({ count: 0 }),
    },
    groundParticipant: {
      findMany: async ({ where }: any) => participants.filter((p) => matches(p, where)),
      findFirst: async ({ where }: any) => participants.find((p) => matches(p, where)) ?? null,
      updateMany: async ({ where, data }: any) => { const rows = participants.filter((p) => matches(p, where)); rows.forEach((r) => Object.assign(r, data)); return { count: rows.length }; },
    },
    ground: {
      findMany: async ({ where }: any) => grounds.filter((g) => matches(g, where)),
      findUnique: async ({ where }: any) => { const g = grounds.find((x) => x.id === where.id); return g ? { ...g, participants: participants.filter((p) => p.groundId === g.id) } : null; },
    },
    groundDocument: { findMany: async ({ where }: any) => documents_.filter((d) => matches(d, where)) },
    workItem: {
      findMany: async ({ where }: any) => items.filter((i) => matches(i, where)),
      findUnique: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id)!, data),
    },
    checkIn: {
      findUnique: async ({ where }: any) => {
        /* With what its work is and who runs it, as the one reading is given them (whatsapp-for-an-organisation.service.ts, whatItIsAbout). */
        const theGround = (groundId: string) => { const g = grounds.find((x) => x.id === groundId); const u = users.find((x) => x.id === g?.initiatorId); return { brief: g?.brief ?? null, initiator: u ? { firstName: u.firstName ?? null, lastName: u.lastName ?? null } : null }; };
        if (w.sessions) { const c = sessions.find((x) => x.id === where.id); return c ? { groundId: c.groundId, status: c.status, ground: theGround(c.groundId) } : null; }
        const p = participants.find((x) => sessionOf(x) === where.id); return p ? { groundId: p.groundId, status: 'IN_PROGRESS', ground: theGround(p.groundId) } : null;
      },
      updateMany: async ({ where, data }: any) => { const rows = sessions.filter((c) => matches(c, where)); rows.forEach((r) => Object.assign(r, data)); return { count: rows.length }; },
    },
    conversationTurn: { create: async ({ data }: any) => { const t = { ...data, createdAt: clock.now }; turns.push(t); return t; } },
    inboundForward: {
      findUnique: async ({ where }: any) => forwards.find((r) => r.providerId === where.providerId) ?? null,
      findFirst: async ({ where }: any) => forwards.find((r) => matches(r, where)) ?? null,
      create: async ({ data }: any) => { const r = { id: `f${forwards.length + 1}`, ...data }; forwards.push(r); return r; },
      update: async ({ where, data }: any) => Object.assign(forwards.find((r) => r.id === where.id)!, data),
    },
  };

  /* The invitation's own accept: the row is linked to the sign-in with that address, made if there is none, as participants.service.ts does. */
  const accept = async (token: string) => {
    const p = participants.find((x) => x.inviteToken === token)!;
    let u = users.find((x) => String(x.email).toLowerCase() === p.email);
    if (!u) { u = { id: `u-${p.email.split('@')[0]}`, organizationId: w.org.id, email: p.email, firstName: '', deletedAt: null, isEmailVerified: true }; users.push(u); }
    Object.assign(p, { userId: u.id, acceptedAt: new Date() });
    accepted.push(p.ground.label);
  };

  /* The WhatsApp door's ports the mail door shares: what is open, the one reading of their words, and accepting invitations (the shared rule). */
  const whatsapp: any = {
    openCheckInsFor: async (_org: string, userId: string) => participants.filter((p) => p.userId === userId && p.ground.initiatorId !== userId).flatMap((p) => (w.sessions
      ? sessions.filter((c) => c.participantId === p.id && ['NOT_STARTED', 'IN_PROGRESS'].includes(c.status) && (!c.availableFrom || c.availableFrom <= clock.now))
        .map((c) => ({ id: c.id, label: p.ground.label, status: c.status, sessionNumber: c.sessionNumber }))
      : [{ id: sessionOf(p), label: p.ground.label, status: 'IN_PROGRESS', sessionNumber: 1 }])),
    acceptTheInvitationsWaiting: (org: string, who: any) => acceptTheInvitationsWaiting(prisma, accept, org, who),
    whatAMessageIs: async (_o: string, _p: string, _u: string, _w: string, open: any[]) => ({ is: 'answer', checkInId: open.length === 1 ? open[0].id : null, stops: false }),
    theirSessionsNow: async () => [], theCheckInsTheyRun: async () => [],
  };
  const email: any = { sendTheAssistantsReply: async (to: string, subject: string, mail: string | { html: string }) => { sent.push({ to, subject, text: typeof mail === 'string' ? mail : theLinesOf(mail).join('\n') }); return 'sent'; } };
  /* An upload is kept as a document whose words are its bytes as text: the stand-in for reading a file. */
  const documents: any = { upload: async (groundId: string, userId: string, file: any, _c: boolean, note: any, o: any) => {
    const text = file.buffer.toString('utf8');
    uploads.push({ groundId, userId, name: file.originalname, text, shared: !!o?.sharedWithTheCheckIn, note: note ?? null });
    const id = `d${uploads.length}`;
    documents_.push({ id, groundId, fileName: file.originalname, content: text, synthesis: null });
    return { id };
  } };
  const anthropic: any = w.model ? { extract: async (system: string, messages: any[], schema: any) => { const content = String(messages?.[0]?.content ?? ''); asked.push({ system, content, schema }); return w.model!(system, content, schema); } } : undefined;
  const conversation: any = {
    open: async (id: string) => { const c = sessions.find((x) => x.id === id && x.status === 'NOT_STARTED'); if (c) Object.assign(c, { status: 'IN_PROGRESS', startedAt: clock.now }); return { checkInId: id }; },
    sendMessage: async (checkInId: string, userId: string, words: string) => {
      answers.push({ checkInId, userId, words });
      turns.push({ checkInId, role: 'PERSON', content: words, createdAt: clock.now });
      return { reply: 'Thank you for this. What happens next?' };
    },
    documentReceived: async (checkInId: string) => { readBacks.push(checkInId); return { reply: w.readBack ?? '' }; },
  };
  const client: any = { attachment: async (_id: any, a: any) => (a.contentBase64 ? Buffer.from(a.contentBase64, 'base64') : null), body: async () => null };
  const readings: any[] = [];
  const assistant: any = { whatTheMessageIs: async (_org: string, _p: any, input: any) => { readings.push(input); return { is: 'note', checkInId: w.placeOutsideMailIn ?? null, stops: false }; } };
  const service = new AForwardFromATeamMemberService(prisma, email, documents, conversation, whatsapp, client, {} as any, anthropic, undefined, undefined, undefined, assistant);
  /* What the door does after the writer's reply runs in the background (R11-18); a spec reads everything sent, so it is let finish. */
  const mail = async (from: string, data: Row = {}) => {
    const became = await service.handle({
      type: 'email.received',
      data: { email_id: `em-${Math.random().toString(36).slice(2)}`, from, to: [`assistant+${w.org.slug}@myground.work`], subject: 'Update', text: 'An update.', created_at: clock.now.toISOString(), ...data },
    });
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
    return became;
  };
  const at = (iso: string) => { clock.now = new Date(iso); };
  /* `whatsapp`: the ports the mail door shares, so a spec can put the real one reading in place of the stand-in. */
  return { service, mail, prisma, people, users, participants, forwards, uploads, sent, answers, accepted, readings, sessionOf, sessions, turns, readBacks, at, items, asked, whatsapp };
}
