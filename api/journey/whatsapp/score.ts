/**
 * SAVED RUNS, SCORED AGAIN WITH THE SAME READING (how-it-went.ts). It calls no model and needs no API.
 *
 *   npx ts-node -T journey/whatsapp/score.ts <whatsapp.md> [more, added together] [--each]
 *
 * --each also says what was found in each chat, to be checked against reading it.
 */
import * as fs from 'fs';
import { askedMostOften, endedForThem, theMessagesIn, theNumbers } from './how-it-went';

const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const chats = files.flatMap((file) => {
  const all = fs.readFileSync(file, 'utf8').split('\n## The moments')[0];
  const [played, fixed = ''] = all.split('\n## The replay of 31 December');
  return [played, fixed].flatMap((part, n) => part.split('\n### ').slice(1).map((text) => ({ file, name: text.split(',')[0], fixed: n === 1, text })));
});
if (!chats.length) throw new Error('No chats were found. Give the whatsapp.md of one or more runs.');
console.log(theNumbers(chats));
if (process.argv.includes('--each')) for (const c of chats) {
  const chat = theMessagesIn(c.text);
  const most = askedMostOften(chat);
  const ended = endedForThem(chat);
  console.log(`\n${c.file}, ${c.name}, ${c.fixed ? 'fixed lines' : 'answers'}${most.times > 1 ? `\n  asked ${most.times} times: ${most.question}` : ''}${ended !== null ? `\n  ended after: ${ended}` : ''}`);
}
