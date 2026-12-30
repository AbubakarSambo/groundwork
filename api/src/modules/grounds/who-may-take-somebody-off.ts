/** Whoever runs a check-in, or an admin of its organisation. Read by the writer (takeSomebodyOff) and by the page that asks first. */
export const mayTakeSomebodyOff = (ground: { initiatorId: string; createdByUserId?: string | null }, reader: { userId: string; role: string }): boolean =>
  ground.initiatorId === reader.userId || (!!ground.createdByUserId && ground.createdByUserId === reader.userId) || reader.role === 'ADMIN';

export const ONLY_WHO_RUNS_IT_TAKES_SOMEBODY_OFF = 'Only the person who runs this check-in, or an administrator of the organisation, can take somebody off it.';
