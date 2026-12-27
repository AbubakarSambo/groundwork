import { whatTheTeamGets, whatTheLeadGets, theSubjectTheTeamSees, THE_TEAM_BUTTON, THE_LEAD_BUTTON } from './one-line-one-link-one-report';

/**
 * ONE LINE, ONE LINK, ONE REPORT.
 *
 * The two emails are the whole of "Get updates from your team": a two-minute setup is only worth
 * anybody's time because of what arrives in the same week. So both are held to the words Hafsah
 * wrote them in on 18 September 2026, and the thing they must never do is lead with the machinery.
 */
const THE_LINE = 'What are your three priorities this quarter, and what is blocking you?';

describe('what the team gets', () => {
  it('says who asked, quotes their line, and says how long it takes', () => {
    const { subject, lines } = whatTheTeamGets({ leadName: 'Hafsah', theOneLine: THE_LINE, by: 'Friday' });
    expect(subject).toBe('Hafsah asked you for a quick update');
    expect(lines[0]).toBe('Hafsah asked you for a quick update.');
    expect(lines[1]).toBe(THE_LINE);
    /* Five, not two: across a hundred real conversations the median was six answers. And the mail
       now says what arrives at the end, which is the reason to spend them. */
    expect(lines[2]).toBe('It takes about ten minutes. Reply by Friday.');
    /* The report is said once, at the foot of the mail ("Hafsah reads the answers, and they go into one report that everybody who took
       part receives."), so these lines no longer say it a first time with "consolidated" (D-134). */
    expect(lines).toHaveLength(3);
    expect(lines.join(' ')).not.toMatch(/report|consolidated/i);
  });

  /* The lead's question is quoted, never paraphrased: it is what they are being asked, and the
     product has no better version of it than the one a person wrote. */
  it('never rewrites the line it was given', () => {
    const odd = 'whats up with the numbers';
    expect(whatTheTeamGets({ leadName: 'Ada', theOneLine: odd, by: null }).lines).toContain(odd);
  });

  it('drops the deadline rather than inventing one', () => {
    const { lines } = whatTheTeamGets({ leadName: 'Ada', theOneLine: THE_LINE, by: null });
    expect(lines).toContain('It takes about ten minutes.');
    expect(lines.join(' ')).not.toMatch(/Friday|by \w+day/);
  });

  /**
   * BEING STRAIGHT ABOUT A TRIAL. Her call, and the reasoning is worth keeping: saying so raises
   * replies, and it makes the team a participant in the evaluation instead of a test subject.
   */
  it('says so when it is a trial, in the lead\'s voice rather than ours', () => {
    const { lines } = whatTheTeamGets({ leadName: 'Ada', theOneLine: THE_LINE, by: 'Friday', aTrial: true });
    const said = lines.join(' ');
    expect(said).toContain('We are trying this out');
    expect(said).toContain('help us be aligned');
    expect(said).toContain('one summary that gives us a shared picture');
    expect(said).not.toMatch(/Groundwork|the product|beta/i);
  });

  it('and says nothing about a trial when it is not one', () => {
    expect(whatTheTeamGets({ leadName: 'Ada', theOneLine: THE_LINE, by: 'Friday' }).lines.join(' '))
      .not.toContain('trying this out');
  });

  it('with a subject that is the same sentence, so the inbox says it too', () => {
    expect(theSubjectTheTeamSees('Hafsah')).toBe('Hafsah asked you for a quick update');
  });
});

describe('what the lead gets', () => {
  /*
   * THE MOMENT OF VALUE, TREATED AS THE PROMISE RATHER THAN A NOTIFICATION. It leads with the fact
   * everybody answered, not with the product's name for the artefact.
   */
  /* Changed 6 December 2026 (Msingi round 8, U4): who answered is named. "All 6 of them" and "Everybody asked has answered" were a count and a label. */
  const SIX = ['Amina Yusuf', 'Kwame Mensah', 'Wanjiru Kamau', 'Peter Otieno', 'Mercy Atieno', 'Joseph Kariuki'];
  it('leads with who answered, by name', () => {
    const { subject, lines } = whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: SIX, runsIt: true });
    expect(subject).toBe('Your team has all checked in');
    /* Its check-in named where the label is given, so one lead running two check-ins can tell their mails apart (the 21 December demo run). */
    expect(whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: SIX, runsIt: true, label: 'Federal requests' }).subject).toBe('Your team has all checked in on "Federal requests"');
    expect(lines[0]).toBe('Amina Yusuf, Kwame Mensah, Wanjiru Kamau, Peter Otieno, Mercy Atieno and Joseph Kariuki have answered. Here is one report.');
  });

  /* Msingi round 7, R6-2, and round 8, U4: a one-person check-in names its one person, never "All 1 of them" or "Everybody asked". */
  it('names one person as one', () => {
    expect(whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: ['Fatuma Bello'], runsIt: true }).lines[0]).toBe('Fatuma Bello has answered. Here is one report.');
  });

  it('counts the people whose name it does not have, never "Everybody"', () => {
    expect(whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: ['Fatuma Bello', null], runsIt: true }).lines[0]).toBe('Fatuma Bello and one other person have answered. Here is one report.');
  });

  it('names all four things the report holds, including the one nothing else says', () => {
    const said = whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: SIX, runsIt: true }).lines.join(' ');
    for (const part of ['what each person said', 'where they line up', 'where they do not', 'what nobody is holding']) {
      expect(said).toContain(part);
    }
  });

  it('and says what it is for, which is the next team meeting', () => {
    expect(whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: SIX.slice(0, 3), runsIt: true }).lines.join(' '))
      .toContain('take into your next team meeting');
  });
});

/*
 * WHAT A PERSON WHO WAS ASKED GETS (round 8 review). One body went to everybody: Fatuma read "Fatuma Bello has answered" about herself, and
 * the lead's "That is the thing to take into your next team meeting". A person asked reads their own words, and how many answered.
 */
describe('what a person who was asked gets', () => {
  const SIX = ['Amina Yusuf', 'Kwame Mensah', 'Wanjiru Kamau', 'Peter Otieno', 'Mercy Atieno', 'Joseph Kariuki'];
  it('reads that their answers are in, and how many answered, with no names and nothing meant for the lead', () => {
    const { subject, lines } = whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: SIX });
    expect(subject).toBe('The report you answered for is ready');
    expect(lines).toEqual(['Your answers are in the report, which is ready to read.', THE_LINE, 'All six people who were asked have answered.']);
    const said = lines.join(' ');
    for (const name of SIX) expect(said).not.toContain(name);
    expect(said).not.toMatch(/team meeting|Someone has answered|has answered\. Here is one report/);
  });

  it('who was the only one asked reads that, and not their own name', () => {
    expect(whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: ['Fatuma Bello'] }).lines).toEqual(['Your answers are in the report, which is ready to read.', THE_LINE, 'You were the only person asked.']);
  });

  it('reads the same whether the names were handed or only how many', () => {
    expect(whatTheLeadGets({ theOneLine: THE_LINE, whoAnswered: [null, null, null] }).lines[2]).toBe('All three people who were asked have answered.');
  });
});

describe('the buttons', () => {
  /* Each says what is on the other side of it, in the fewest words that can. */
  it('say what pressing them does and nothing else', () => {
    expect(THE_TEAM_BUTTON).toBe('Join the check-in');
    expect(THE_LEAD_BUTTON).toBe('Read the report');
  });
});
