import { describe, it, expect } from 'vitest'
import { theDetailsAsSentences } from './a-detail-as-a-sentence'

/* The five sentences the boards review quoted, as the lead reads them (boards pass 4, defect 4), and the details a deal carries. */
describe('a deal\'s details are plain sentences, never a field name glued to a value', () => {
  it('reads the five sentences the review quoted', () => {
    expect(theDetailsAsSentences([['Units', '6']])).toEqual(['It is for 6 units.'])
    expect(theDetailsAsSentences([['Units', '40']])).toEqual(['It is for 40 units.'])
    expect(theDetailsAsSentences([['Next step', 'send the quote'], ['Next step by', 'Friday']])).toEqual(['Send the quote by Friday.'])
    expect(theDetailsAsSentences([['Quoted', 'KES 30,000']])).toEqual(['The quote was KES 30,000.'])
    expect(theDetailsAsSentences([['Need', '5 units']])).toEqual(['The customer needs 5 units.'])
  })
  it('says a next-step day with no next step, and a value that already has its word', () => {
    expect(theDetailsAsSentences([['Next step by', 'Friday']])).toEqual(['The next step is due by Friday.'])
    expect(theDetailsAsSentences([['Units', '6 units']])).toEqual(['It is for 6 units.'])
  })
  /* Changed for D-02-R12-01 (fix plan 13, Q7): this pinned the generic "The <label> is <value>." slot, which read "The site is east row."
     and "The type is power.". The reading writes any other detail as a whole sentence, said as written; a bare value under a label
     nobody worded is put into no slot of ours. */
  it('says any other detail as the whole sentence the reading wrote, and puts a bare value into no slot', () => {
    expect(theDetailsAsSentences([['Plan', 'Zawadi Ochieng plans to have the map page done by 20 January 2027.']])).toEqual(['Zawadi Ochieng plans to have the map page done by 20 January 2027.'])
    expect(theDetailsAsSentences([['Amount', 'KES 45,000'], ['Parties', 'Kamau and Apex']])).toEqual([])
  })
  it('says nothing for a detail with nothing in it', () => {
    expect(theDetailsAsSentences([['Contact', '  ']])).toEqual([])
  })
  it('no sentence has a colon, an arrow or a doubled full stop', () => {
    const all = theDetailsAsSentences([['Units', '6'], ['Value', 'KES 30,000.'], ['Price each', 'KES 5,000'], ['Contact', 'Rose'], ['Buying date', '2026-10-30'], ['Budget stated', 'KES 15,000'], ['Decision maker', 'the owner'], ['Quote accepted', 'yes']])
    for (const s of all) expect(s).not.toMatch(/:|→|\.\./)
  })
})

describe('where it stands (D-355W, retest 9)', () => {
  it('is said as the sentence the record keeps, never "The where it stands are ..."', () => {
    expect(theDetailsAsSentences([['Where it stands', 'It has happened before.']])).toEqual(['It has happened before.'])
  })
})

/* The incident details are sentences of the reading, said as written (N2: D-02-R9-03, D-03-R10-02, R4-03 Every incident). */
describe('an incident\'s details, as the lead reads them', () => {
  it('says a fix, an impact and the next step as their own sentences, never inside one of ours', () => {
    const said = theDetailsAsSentences([
      ['Fix', 'The technician came on Wednesday and the Kigulya fridge is holding 4 degrees again.'],
      ['Impact', 'Kigulya sent mothers to Bulima for their vaccines.'],
      ['Next step', 'Ruth asks the technician for a photo of the job card on Tuesday.'],
    ])
    expect(said).toEqual([
      'The technician came on Wednesday and the Kigulya fridge is holding 4 degrees again.',
      'Kigulya sent mothers to Bulima for their vaccines.',
      'Ruth asks the technician for a photo of the job card on Tuesday.',
    ])
    for (const s of said) expect(s).not.toMatch(/^The (fix|impact|next step) is /)
  })
})

/* What is asked of an office is a whole sentence of the reading too (P3: D-02-R12-01: "The what is asked is take it up with Powerline."). */
describe('what is asked, as the lead reads it', () => {
  it('is said as written, never inside "The what is asked is"', () => {
    expect(theDetailsAsSentences([['What is asked', 'Jubilee asks for the KPLC outage notice before the claim is filed.']])).toEqual(['Jubilee asks for the KPLC outage notice before the claim is filed.'])
  })
})

/* The incidents on Achieng's freight board, from the bed's own rows (D-02-R12-01): "The site is east row.", "The type is power." and "The
   downtime is about 20 minutes each." were the generic slot. Each fixed label has its own sentence now. */
describe('an incident\'s site, kind and downtime, as Achieng reads them', () => {
  it('says each in a whole sentence of its own', () => {
    const said = theDetailsAsSentences([['Site', 'east row'], ['Type', 'power'], ['Downtime', 'about 20 minutes each'], ['Type', 'equipment'], ['On time', '14 loads, 2 late']])
    expect(said).toEqual(['It happened at east row.', 'It is a power problem.', 'It was down for about 20 minutes each.', 'It is an equipment problem.', "The site's on-time record is 14 loads, 2 late."])
    for (const s of said) expect(s).not.toMatch(/^The (site|type|downtime) is /)
  })
})

/* A kind's fixed label whose value the reading wrote as a whole sentence (20-day run, retest 14, D-02-R12-01): the cold room's reefer plugs
   read "It was down for Unit 14 and unit 22 on the east row were each down for about 20 minutes on Friday night." */
describe('a whole sentence under a fixed label, as the lead reads it', () => {
  it('is said as written, and only a bare value goes into our sentence', () => {
    expect(theDetailsAsSentences([['Downtime', 'Unit 14 and unit 22 on the east row were each down for about 20 minutes on Friday night.']]))
      .toEqual(['Unit 14 and unit 22 on the east row were each down for about 20 minutes on Friday night.'])
    expect(theDetailsAsSentences([['Downtime', 'Power was off from about 11pm to 4am.']])).toEqual(['Power was off from about 11pm to 4am.'])
    expect(theDetailsAsSentences([['Downtime', '5 hours'], ['Site', 'east row, sockets 14 and 22 by the wash bay']]))
      .toEqual(['It was down for 5 hours.', 'It happened at east row, sockets 14 and 22 by the wash bay.'])
  })
})
