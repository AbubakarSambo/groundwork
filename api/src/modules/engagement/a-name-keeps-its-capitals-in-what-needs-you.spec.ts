/**
 * RECORDING 13, F5.E5. Fatima's Friday "Three things need you today" email read "In “Federal requests”, import Duty Exemption Certificate for the
 * packaging machinery is said to be waiting..." and "tED/IDEC/2026/0418 sugar refinery spare parts": the first letter of every risk was made
 * small after "In ...,", and these two open with their item's name. A name keeps its own capitals.
 */
import { theSameDayMessage } from './a-risk-told-the-same-day';

const risk = (itemName: string, text: string, label: string): any => ({ itemName, text, says: text, because: '', label });

describe('what needs you today keeps a name as it is written', () => {
  it('Fatima reads each item by its own name, and a plain sentence still reads on after "In ...,"', () => {
    const said = theSameDayMessage('Fatima', [
      risk('Import Duty Exemption Certificate for the packaging machinery', 'Import Duty Exemption Certificate for the packaging machinery is said to be waiting on somebody else to act after its Tuesday 5 January due day passed.', 'Federal requests'),
      risk('TED/IDEC/2026/0418 sugar refinery spare parts', 'TED/IDEC/2026/0418 sugar refinery spare parts is said to be waiting on somebody else to act after its Monday 30 November 2026 due day passed.', 'Federal requests'),
      risk('National Sugar Development Council (Amendment) Bill 2026', 'The National Sugar Development Council (Amendment) Bill 2026 is written down with nothing said since about it moving.', 'National Assembly'),
    ], 'http://localhost/board', true, "Monday's summary");
    console.log(`WHAT FATIMA READS\n${said}`);
    expect(said).toContain('In “Federal requests”, Import Duty Exemption Certificate for the packaging machinery is said to be waiting');
    expect(said).toContain('In “Federal requests”, TED/IDEC/2026/0418 sugar refinery spare parts is said to be waiting');
    expect(said).toContain('In “National Assembly”, the National Sugar Development Council (Amendment) Bill 2026 is written down');
    expect(said).not.toMatch(/import Duty|tED\//);
  });
});
