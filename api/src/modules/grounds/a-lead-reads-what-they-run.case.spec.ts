import { whatTheyMayRead, leadsTheSameDepartment, groundsAViewerMayList } from './who-may-read-this-check-in';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * A LEAD READS WHAT THEY RUN, AND THE SHARED LEVEL OF WHAT THEIR DEPARTMENT RUNS. LEAD was a role
 * consulted in two places, neither a read; a lead could not see their own team's check-ins unless
 * they happened to have started them. Blank departments never match: no department is no scope.
 */
/* With its team report shared: before that a lead of the same department reads nothing of it (D-326W). */
const checkIn = { organizationId: 'org', scenario: 'NEW_PROJECT' as const, initiatorId: 'other-lead', participants: [], leadDepartment: 'Finance', report: { releasedAt: new Date('2026-12-01') } };

describe('a lead', () => {
  it('reads at lead on what they run, whatever their department', () => {
    expect(whatTheyMayRead('me', { role: 'LEAD', organizationId: 'org', department: null }, { ...checkIn, initiatorId: 'me' })).toBe('lead');
  });
  it('reads at shared on a check-in run by a lead of their own department, and nothing on another department\'s', () => {
    expect(whatTheyMayRead('me', { role: 'LEAD', organizationId: 'org', department: 'Finance' }, checkIn)).toBe('shared');
    expect(whatTheyMayRead('me', { role: 'LEAD', organizationId: 'org', department: 'Sales' }, checkIn)).toBeNull();
  });
  it('a blank department is nobody\'s, on either side', () => {
    expect(leadsTheSameDepartment({ role: 'LEAD', organizationId: 'org', department: '' }, { ...checkIn, leadDepartment: '' })).toBe(false);
    expect(leadsTheSameDepartment({ role: 'LEAD', organizationId: 'org', department: null }, checkIn)).toBe(false);
    expect(leadsTheSameDepartment({ role: 'LEAD', organizationId: 'org', department: 'Finance' }, { ...checkIn, leadDepartment: null })).toBe(false);
  });
  it('a MEMBER in the same department gets nothing from it; the grant is the role\'s', () => {
    expect(whatTheyMayRead('me', { role: 'MEMBER', organizationId: 'org', department: 'Finance' }, checkIn)).toBeNull();
  });
  it('and the list carries the department\'s leads for a LEAD only', () => {
    const asLead = groundsAViewerMayList('me', { role: 'LEAD', organizationId: 'org' }, 'org', ['l1', 'l2']) as any;
    /* Updated in the privacy sweep: the department's leads, except for the evaluation check-ins they run (decision 75, item 25). */
    /* And never one the person who runs it has not confirmed yet (D-270W). */
    /* And only once the team's report is shared, as People and setup says, the same answer opening gives (D-326W). */
    expect(asLead.OR).toContainEqual({ initiatorId: { in: ['l1', 'l2'] }, scenario: { notIn: expect.arrayContaining(['PIP', 'NEW_HIRE']) }, status: { notIn: ['AWAITING_APPROVAL', 'AWAITING_LEAD'] }, report: { releasedAt: { not: null } } });
    const asMember = groundsAViewerMayList('me', { role: 'MEMBER', organizationId: 'org' }, 'org', ['l1']) as any;
    expect(JSON.stringify(asMember)).not.toContain('l1');
  });
  it('the schema note that a LEAD inherits nothing now names this one read', () => {
    /* The note IS a comment, so it is read as one: the doc lines on the LEAD value, not the stripped source. */
    const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '');
    const schema = strip(readFileSync(join(__dirname, '..', '..', '..', 'prisma', 'schema.prisma'), 'utf8'));
    const leadNote = schema.split('\n').filter((l) => l.trim().startsWith('///')).join('\n');
    expect(leadNote).toMatch(/fix plan E5, amending/);
    expect(leadNote).toContain('who-may-read-this-check-in.ts');
  });
});

describe('the chief executive or finance, reading by their duty', () => {
  const { readsByTheirDuty, maySee } = require('./who-may-read-this-check-in');
  const outside = { organizationId: 'org', initiatorId: 'achieng', createdByUserId: 'achieng', status: 'ACTIVE', scenario: 'TEAM_UPDATES', mode: 'SHARED', participants: [] };
  const holder = { role: 'MEMBER', organizationId: 'org', email: 'zainab@x.test', readsByDuty: true };

  it('reads a check-in they are not in at the shared level, never as its lead', () => {
    expect(whatTheyMayRead('zainab', holder, outside as any)).toBe('shared');
    expect(maySee('zainab', holder, outside)).toBe(true);
  });
  it('reads nothing once the duty is somebody else\'s, or when nobody asked who holds it', () => {
    expect(whatTheyMayRead('zainab', { ...holder, readsByDuty: false }, outside as any)).toBeNull();
    expect(whatTheyMayRead('zainab', { role: 'MEMBER', organizationId: 'org' }, outside as any)).toBeNull();
  });
  it('never reads one its lead keeps private, one about a person, one nobody is invited to yet, or another organisation\'s', () => {
    expect(readsByTheirDuty(holder, { ...outside, mode: 'PRIVATE' })).toBe(false);
    for (const scenario of ['PIP', 'NEW_HIRE']) expect(readsByTheirDuty(holder, { ...outside, scenario })).toBe(false);
    for (const status of ['AWAITING_APPROVAL', 'AWAITING_LEAD']) expect(readsByTheirDuty(holder, { ...outside, status })).toBe(false);
    expect(readsByTheirDuty(holder, { ...outside, organizationId: 'another' })).toBe(false);
  });
  it('and where the row was read without its mode, scenario or status, the answer is no', () => {
    for (const left of ['mode', 'scenario', 'status']) expect(readsByTheirDuty(holder, { ...outside, [left]: undefined })).toBe(false);
  });
  it('is offered the same check-ins in the list, and only in their own organisation', () => {
    const theirs = { mode: 'SHARED', scenario: { notIn: expect.arrayContaining(['PIP', 'NEW_HIRE']) }, status: { notIn: ['AWAITING_APPROVAL', 'AWAITING_LEAD'] } };
    expect((groundsAViewerMayList('zainab', holder as any, 'org') as any).OR).toContainEqual(theirs);
    expect((groundsAViewerMayList('zainab', holder as any, 'another') as any).OR).not.toContainEqual(theirs);
    expect((groundsAViewerMayList('zainab', { ...holder, readsByDuty: false } as any, 'org') as any).OR).not.toContainEqual(theirs);
  });
});

describe('D-270W: a check-in the person who runs it has not confirmed', () => {
  it('is not opened by a lead of the same department, the same answer the list gives', () => {
    const { maySee } = require('./who-may-read-this-check-in');
    const waiting = { organizationId: 'org', initiatorId: 'thabo', createdByUserId: 'baraka', status: 'AWAITING_LEAD', scenario: 'TEAM_UPDATES', leadDepartment: 'Freight', participants: [] };
    const achieng = { role: 'LEAD', organizationId: 'org', department: 'Freight', email: 'achieng@x.test' };
    expect(maySee('achieng', achieng, waiting)).toBe(false);
    expect(maySee('achieng', achieng, { ...waiting, status: 'OPEN', report: { releasedAt: new Date() } })).toBe(true);
    expect(maySee('thabo', achieng, waiting)).toBe(true);
  });
});

describe('D-326W: a check-in a lead of the same department is not in', () => {
  const open = { organizationId: 'org', initiatorId: 'achieng', createdByUserId: 'achieng', status: 'ACTIVE', scenario: 'TEAM_UPDATES', leadDepartment: 'Freight', participants: [] };
  const thabo = { role: 'LEAD', organizationId: 'org', department: 'Freight', email: 'thabo@x.test' };
  it('is neither listed nor opened before the team\'s report is shared, as People and setup tells him', () => {
    const { maySee } = require('./who-may-read-this-check-in');
    expect(maySee('thabo', thabo, { ...open, report: null })).toBe(false);
    expect(maySee('thabo', thabo, open)).toBe(false);
  });
  it('is read at the shared level once it is', () => {
    const { whatTheyMayRead } = require('./who-may-read-this-check-in');
    expect(whatTheyMayRead('thabo', thabo, { ...open, report: { releasedAt: new Date() } })).toBe('shared');
  });
});
