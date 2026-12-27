import { apiClient } from './client'

/** RELEASE 6: the company's direction, each team's brief, and each person's recommitment (api modules/direction). */
export interface DirectionRead {
  on: boolean
  mayChange?: boolean
  /** After who must agree is changed: what changed for each person, in sentences (D-07-R10-03). */
  changed?: string[]
  direction?: null | {
    version: number
    setOn: string
    setBy: string | null
    /** The reader set it, so it is said to them as "you". */
    setByYou?: boolean
    now: { title: string; says: string }[]
    whatChanged: { n: number; label: string; says: string }[]
    /** Who must agree, as the person who set it chose (D-07-05): the head of a team, the lead of a check-in, or a person. The count reads the same list. */
    teams: { key: string; groundId: string | null; for: 'team' | 'checkIn' | 'person'; title: string; says: string; tag: string; approved: boolean; youLeadIt?: boolean }[]
    /** The question for the person who set it, while she has not said who must agree. */
    whoMustAgreeAsks?: string | null
    realigned: { title: string; says: string }[]
    /** The answer in one sentence, counted on the server (D-07-01). */
    realignedSays: string
    nextCheckOn: string
    revisions: { version: number; setOn: string; says: string }[]
  }
}
export interface TeamsBrief {
  team: string
  lead: string | null
  says: string
  items: { verb: string; says: string; tone: 'rec' | 'att' | 'con' }[]
  unclear: string | null
  approvedSays: string | null
  questionsNow: string[]
  mayChange: boolean
  raw?: { items: { verb: string; what: string; whoParticipantId?: string | null }[]; unclear?: string | null; questionsNow?: { asks: string; replaces?: string | null }[] } | null
}
export interface WhoMustAgree { teams?: string[]; groundIds?: string[]; userIds?: string[] }
export interface WhoCouldAgree {
  teams: { team: string; headUserId: string | null; headName: string | null }[]
  checkIns: { groundId: string; label: string; leadUserId: string | null; leadName: string | null }[]
  people: { userId: string; name: string }[]
}
const data = <T,>(r: any) => ((r.data as any)?.data ?? r.data) as T

export const directionApi = {
  read: () => apiClient.get('/direction').then((r) => data<DirectionRead>(r)),
  setNew: (body: { now: Record<string, string>; whatChanged: Record<string, string>; whoMustAgree?: WhoMustAgree }) => apiClient.put('/direction', body).then((r) => data<DirectionRead>(r)),
  whoCouldAgree: () => apiClient.get('/direction/who-could-agree').then((r) => data<WhoCouldAgree>(r)),
  setWhoMustAgree: (body: WhoMustAgree) => apiClient.put('/direction/who-must-agree', body).then((r) => data<DirectionRead>(r)),
  mine: () => apiClient.get('/direction/mine').then((r) => data<{ goals: { id: string; groundId: string; name: string; target: number | null; team: string | null; decided: string | null }[]; stopped: { name: string; outcome: string }[] }>(r)),
  recommit: (body: { objectiveId: string; outcome: 'continue' | 'change' | 'stop'; newName?: string; newTarget?: number | null }) => apiClient.post('/direction/recommit', body).then((r) => data<{ outcome: string; says: string }>(r)),
  brief: (groundId: string) => apiClient.get(`/direction/teams/${groundId}`).then((r) => data<TeamsBrief>(r)),
  setBrief: (groundId: string, body: { items: { verb: string; what: string; whoParticipantId?: string | null }[]; unclear?: string; questionsNow?: { asks: string; replaces?: string }[] }) => apiClient.put(`/direction/teams/${groundId}/brief`, body).then((r) => data<TeamsBrief>(r)),
  approve: (key: string, means?: string) => apiClient.post(`/direction/teams/${encodeURIComponent(key)}/approve`, means ? { means } : {}).then((r) => data<DirectionRead>(r)),
}
