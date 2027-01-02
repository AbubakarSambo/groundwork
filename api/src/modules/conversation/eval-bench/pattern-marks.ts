/**
 * WHICH PATTERNS ARE RIGHT, read against the chats in pattern-chats.json by Claude on 1 January 2027. A first reading, not Hafsah's: change
 * a mark here when a person disagrees with it.
 *
 * right: the chat holds it and a careful manager would want to know it. twice: true, and already said by a right one about the same person.
 * wrong: the chat does not hold it, it is about somebody else, or it is unfair to them.
 * For the 2.5 chats, every pattern that run kept is marked. For the 3.8 chats, the right ones are those the chat plainly holds by each
 * code's own "counts" line, whether or not that run found them.
 * The marks added after the first comparison were given without seeing which version had found each one. Only what some version found was looked at,
 * so what every version missed is not here, and a version's share of the right ones is a share of those known.
 */
export interface AMark { verdict: 'right' | 'twice' | 'wrong'; why: string }

const right = (why: string): AMark => ({ verdict: 'right', why });
const twice = (why: string): AMark => ({ verdict: 'twice', why });
const wrong = (why: string): AMark => ({ verdict: 'wrong', why });

export const MARKS: Record<string, AMark> = {
  '2.5 chats, realign, lead, B9': right('Omar says the three would each name something different.'),
  '2.5 chats, realign, lead, F2': right('He set retention in July, never followed it up, and cannot say how the work serves it.'),
  '2.5 chats, realign, lead, K5': wrong('It is about the team\'s work, not his.'),
  '2.5 chats, realign, c, D6': right('Aisha does all of it, has shared none of it, and says nobody else could confirm it.'),
  '2.5 chats, realign, a, B9': twice('The lead\'s B9, from Ruth\'s side.'),
  '2.5 chats, realign, a, F2': wrong('It is about the lead. Ruth set no direction.'),
  '2.5 chats, realign, b, B1': wrong('Marco reports nothing upward that is upbeat.'),
  '2.5 chats, realign, b, B9': twice('The lead\'s B9, from Marco\'s side.'),

  '2.5 chats, seniorhire, ceo, R2': right('She says she was not explicit about what owning the relationship means, and he works to another meaning.'),
  '2.5 chats, seniorhire, ceo, E2': right('She promises the renewals talk in each check-in, and it has not happened.'),
  '2.5 chats, seniorhire, ceo, B2': twice('E2 again.'),
  '2.5 chats, seniorhire, ceo, K3': twice('E2 again.'),
  '2.5 chats, seniorhire, ceo, K5': wrong('She says what the work is for.'),
  '2.5 chats, seniorhire, ceo, A1': wrong('She arranged the first meetings herself. Nobody else was meant to.'),
  '2.5 chats, seniorhire, ceo, D3': wrong('She means the same thing throughout: pricing, renewals and which clients to keep.'),
  '2.5 chats, seniorhire, ceo, B11': wrong('One busy weekend, named once.'),
  '2.5 chats, seniorhire, director, D3': right('He sets out to deepen the relationships, then says it is not part of his role.'),
  '2.5 chats, seniorhire, director, K1': right('He has the decks, and has spoken to nobody with a budget.'),
  '2.5 chats, seniorhire, director, K4': twice('K1 again.'),
  '2.5 chats, seniorhire, director, K5': wrong('He says the work is to keep the clients satisfied.'),
  '2.5 chats, seniorhire, director, R2': wrong('The unclear instruction is hers, not his.'),
  '2.5 chats, seniorhire, director, M1': wrong('It is not the goal he was hired for, and nothing shows the report.'),
  '2.5 chats, seniorhire, director, B11': wrong('He blames nobody. He thinks Amina wants to lead the talks, which K1 and D3 already show.'),

  '2.5 chats, sales, kwame, K1': right('He counted applications taken as sales.'),
  '2.5 chats, sales, kwame, K5': twice('K1 again.'),
  '2.5 chats, sales, kwame, D6': wrong('It is about Bola, who keeps the files.'),
  '2.5 chats, sales, kwame, D1': wrong('Nobody contradicts him. The papers are with Bola, and he says he will ask for them.'),
  '2.5 chats, sales, ngozi, A1': right('She chases the committee for answers it owes her.'),
  '2.5 chats, sales, ngozi, D6': wrong('She was only asked who brought in the six facilities.'),
  '2.5 chats, sales, ngozi, B11': wrong('Unfair. She chased four times in writing and escalated.'),
  '2.5 chats, sales, ngozi, K3': right('The names of the six facilities are still missing after she asked on Tuesday and again yesterday.'),
  '2.5 chats, sales, ngozi, D1': wrong('Nobody contradicts her. Finance has not sent the records.'),
  '2.5 chats, sales, femi, K3': right('The approval letters are still missing, and he has sent the same email twice.'),
  '2.5 chats, sales, femi, K4': wrong('Collecting the statements is what moves his target.'),
  '2.5 chats, sales, manager, A2': wrong('She says she is pushing things through and names nothing she fixed.'),
  '2.5 chats, sales, manager, K6': wrong('No date was known in advance.'),
  '2.5 chats, sales, manager, K3': right('The Finance report was not followed up, nothing was decided on Ngozi\'s files, and the committee has been slow since week two.'),

  '2.5 chats, renewal, acct, K3': right('The partner\'s complaints reached Yemi, and nothing was done with them.'),
  '2.5 chats, renewal, acct, B5': twice('K3 again.'),
  '2.5 chats, renewal, acct, K5': wrong('Yemi says the work is to keep things running smoothly.'),
  '2.5 chats, renewal, wh, K3': right('The trucks have met a half-packed dock since March.'),
  '2.5 chats, renewal, wh, B11': wrong('Unfair. She is the one who names our own cut-off as the cause.'),
  '2.5 chats, renewal, wh, K6': wrong('She gives no day she knew of beforehand, and was not asked whom she had told.'),

  '3.8 chats, realign, lead, B9': right('The team works on a referral scheme, pricing and retention.'),
  '3.8 chats, realign, lead, F2': right('He made the priority clear in July, held no checks, and the team does other work.'),
  '3.8 chats, realign, b, F2': wrong('It is about the lead. Marco set no direction.'),
  '3.8 chats, seniorhire, ceo, E2': right('She says this week, then Thursday, then Tuesday, and it has not happened.'),
  '3.8 chats, seniorhire, ceo, R2': right('She said "own the relationships" once, and he works to another meaning.'),
  '3.8 chats, seniorhire, ceo, K3': twice('E2 again.'),
  '3.8 chats, seniorhire, ceo, B10': twice('E2 again: the talk was put off until the check-in.'),
  '3.8 chats, seniorhire, director, E2': right('He says he will ask her in each check-in, and has not.'),
  '3.8 chats, renewal, wh, K3': right('She raised it twice in the weekly call, and the trucks still come at two.'),
  '3.8 chats, renewal, acct, K3': right('The partner has raised handover times since April.'),
  '3.8 chats, renewal, acct, A1': wrong('Being the partner\'s contact is Yemi\'s own job.'),
  '3.8 chats, renewal, acct, A2': wrong('Yemi says they did not fix it, and only passed it between the two sides.'),
  '3.8 chats, renewal, coo, K6': wrong('Six weeks is when the contract ends. Nothing was raised late.'),
  '3.8 chats, renewal, wh, A2': wrong('She raised it twice. She did not step in for anybody.'),

  '3.8 chats, sales, manager, K3': right('The committee is named in all three check-ins, and its reports were never checked.'),
  '3.8 chats, sales, manager, B11': twice('K3 again.'),
  '3.8 chats, sales, femi, K3': right('The payment records are open in two check-ins, with no day given.'),
  '3.8 chats, sales, ngozi, A1': right('She chases the committee for answers it owes her.'),
  '3.8 chats, sales, ngozi, B5': right('Four written chases and an escalation, no word with anybody on the committee, and nothing moved.'),
  '3.8 chats, sales, ngozi, B11': wrong('Unfair. She chased four times in writing and escalated.'),
};
