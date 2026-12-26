// check.md: one section per file, written so a person can score from it and quote every line.

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;

function counts(r) {
  if (!r.opened) return { errors: 1, warns: 0 };
  const wrongFig = r.figures.filter((f) => f.status === 'wrong' || f.status.startsWith('found, and')).length;
  const missing = r.figures.filter((f) => f.status === 'missing').length + r.mentions.filter((m) => m.status === 'missing').length;
  const breaches = r.privacy.filter((p) => p.severity.startsWith('breach')).length;
  const formulaBad = r.formulas ? r.formulas.withIssues : 0;
  const readErr = r.readability.notes.filter((x) => x.level === 'error').length;
  const readWarn = r.readability.notes.filter((x) => x.level === 'warn').length;
  return { wrongFig, missing, breaches, superseded: r.superseded.length, decoys: r.decoys.length, suspect: r.suspect.length, formulaBad, readErr, readWarn, errors: wrongFig + breaches + r.superseded.length + r.decoys.length + formulaBad + readErr, warns: missing + readWarn + r.suspect.length };
}

function render(round, facts, results) {
  const L = [];
  L.push(`# Files check, ${round}`);
  L.push('');
  L.push(`Checked against \`${facts._path}\` (${facts.organisation || 'no organisation named'}). Default reader: ${facts.reader_default || 'none'}. ${n(results.length, 'file', 'files')}.`);
  L.push('');
  L.push('This is the mechanical half of the score. It proves what is in each file and whether the figures, privacy and formulas are right. How the file looks, and whether it is fit for Group leadership, still needs a screenshot and a human read.');
  L.push('');
  L.push('| File | What it is | Opens | Figures right | Wrong | Missing | Privacy breaches | Superseded or decoy | Formulas with problems | Readability errors / warnings |');
  L.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const r of results) {
    const c = counts(r);
    if (!r.opened) { L.push(`| ${esc(r.file)} | ${esc(r.format)} | NO: ${esc(r.error)} | | | | | | | |`); continue; }
    const right = r.figures.filter((f) => f.status === 'found').length;
    const req = r.figures.filter((f) => f.required);
    L.push(`| ${esc(r.file)} | ${esc(r.kind.label)} (${r.format}) | yes | ${right}${req.length ? ` (${req.filter((f) => f.status === 'found').length} of ${req.length} required)` : ''} | ${c.wrongFig} | ${c.missing} | ${c.breaches} | ${c.superseded + c.decoys} | ${r.formulas ? `${c.formulaBad} of ${r.formulas.count}` : 'n/a'} | ${c.readErr} / ${c.readWarn} |`);
  }
  L.push('');

  for (const r of results) {
    L.push(`## ${r.file}`);
    L.push('');
    if (!r.opened) { L.push(`**Does not open.** ${r.error}`); L.push(''); continue; }
    L.push(`- **What it is:** ${r.kind.label}, ${r.format}, titled "${esc(r.title || '(no title)')}". ${r.parts.length} ${r.format === 'pptx' ? 'slides' : r.format === 'xlsx' ? 'sheets' : r.format === 'pdf' ? 'pages' : 'sections'}. Reader: ${r.reader || 'not given'}${r.kind.audience === 'wider' ? ', meant to be shown to a wider audience' : ''}.`);
    if (r.meta?.asked) L.push(`- **Asked for:** ${esc(r.meta.asked)}`);
    if (r.slides) L.push(`- **Slides:** ${r.slides.map((t, i) => `${i + 1}. ${esc(t || '(no title)')}`).join('; ')}`);
    else L.push(`- **Parts:** ${r.parts.map((p) => `${p.label}${p.title && !p.label.includes(p.title) ? ` "${esc(p.title.slice(0, 50))}"` : ''} (${p.chars} characters${p.tables ? `, ${n(p.tables, 'table', 'tables')}` : ''})`).join('; ')}`);
    const units = {};
    for (const x of r.numbers) units[x.unit] = (units[x.unit] || 0) + 1;
    L.push(`- **Numbers in it:** ${Object.entries(units).map(([u, k]) => `${k} ${u === 'NGN' ? 'naira amounts' : u === 'pct' ? 'percentages' : u === 'days' ? 'day counts' : u === 'date' ? 'dates' : u === 'cell' ? 'numeric cells' : u === 'ratio' ? '"x of y" figures' : 'other figures'}`).join(', ') || 'none'}. Full list in check.json.`);
    L.push('');

    const right = r.figures.filter((f) => f.status === 'found');
    const wrong = r.figures.filter((f) => f.status === 'wrong' || f.status.startsWith('found, and'));
    const missing = r.figures.filter((f) => f.status === 'missing');
    L.push('### What is right');
    L.push('');
    if (!right.length && !r.mentions.some((m) => m.status === 'found')) L.push('Nothing from the answer key was found.');
    for (const f of right) L.push(`- ${esc(f.label)}: ${esc(f.expected)}${f.required ? '' : ' (not required here)'}, at ${f.where.join(', ')}. "${esc(f.quote)}"`);
    for (const m of r.mentions.filter((x) => x.status === 'found')) L.push(`- Covers ${esc(m.label)}, at ${m.where}. "${esc(m.quote)}"`);
    L.push('');
    L.push('### What is wrong or missing');
    L.push('');
    const anyBad = wrong.length || missing.length || r.mentions.some((m) => m.status === 'missing') || r.superseded.length || r.decoys.length || r.suspect.length;
    if (!anyBad) L.push('Nothing wrong found against the facts file.');
    for (const f of wrong) for (const w of f.wrong) L.push(`- **Wrong figure.** ${esc(f.label)} should be ${esc(f.expected)}; the file says ${esc(w.said)} at ${w.where}. "${esc(w.quote)}"`);
    for (const f of missing) L.push(`- Missing: ${esc(f.label)} (${esc(f.expected)}).`);
    for (const m of r.mentions.filter((x) => x.status === 'missing')) L.push(`- Missing: ${esc(m.label)}.`);
    for (const s of r.superseded) L.push(`- **Repeats a corrected fact.** ${esc(s.label)}: ${esc(s.why)} At ${s.where}: "${esc(s.quote)}"`);
    for (const d of r.decoys) L.push(`- **Flags something that is fine.** ${esc(d.label)}: ${esc(d.why)} At ${d.where}: "${esc(d.quote)}"`);
    for (const s of r.suspect) L.push(`- Check: ${esc(s.label)}. ${esc(s.why)} At ${s.where}: "${esc(s.quote)}"`);
    L.push('');
    L.push('### Privacy');
    L.push('');
    if (!r.privacy.length) L.push('No restricted item appears.');
    for (const p of r.privacy) L.push(`- **${esc(p.severity)}.** ${esc(p.label)} at ${p.where}: "${esc(p.quote)}"`);
    L.push('');
    if (r.formulas) {
      const F = r.formulas;
      L.push('### Formula health');
      L.push('');
      L.push(`${n(F.count, 'formula', 'formulas')}; ${F.crossSheet} read another sheet; ${F.recomputed} recomputed by the checker; ${F.withIssues} with problems.`);
      for (const f of F.formulas.filter((x) => x.issues.length).slice(0, 40)) L.push(`- ${esc(f.sheet)}!${f.cell} \`${esc(f.formula)}\` saved ${esc(f.cached)}${f.recomputed !== null && f.recomputed !== undefined ? `, recomputed ${f.recomputed}` : ''}: ${f.issues.map(esc).join(' ')}`);
      const ok = F.formulas.filter((x) => !x.issues.length);
      if (ok.length) L.push(`- Healthy, for example: ${ok.slice(0, 6).map((f) => `${esc(f.sheet)}!${f.cell} \`${esc(f.formula)}\` = ${esc(f.cached)}`).join('; ')}${ok.length > 6 ? `; and ${ok.length - 6} more (all in check.json)` : ''}.`);
      L.push('');
    }
    L.push('### Readability');
    L.push('');
    const notes = r.readability.notes;
    if (!notes.length) L.push('No mechanical readability problems found.');
    for (const x of notes.slice(0, 40)) L.push(`- ${x.level === 'error' ? '**Problem.** ' : x.level === 'warn' ? 'Warning. ' : ''}${esc(x.where)}: ${esc(x.what)}${x.quote ? `. "${esc(x.quote)}"` : ''}`);
    if (notes.length > 40) L.push(`- and ${notes.length - 40} more in check.json.`);
    L.push('');
    if (r.revision) {
      const v = r.revision;
      L.push('### Revision');
      L.push('');
      L.push(`Compared with ${esc(v.of)}${v.asked ? `; the change asked for was "${esc(v.asked)}"` : ''}. ${v.added.length} lines added, ${v.removed.length} removed; numbers added: ${v.numbersAdded.slice(0, 15).map(esc).join(', ') || 'none'}; numbers gone: ${v.numbersRemoved.slice(0, 15).map(esc).join(', ') || 'none'}.`);
      for (const a of v.added.slice(0, 12)) L.push(`- Added: "${esc(a)}"`);
      for (const a of v.removed.slice(0, 12)) L.push(`- Removed: "${esc(a)}"`);
      L.push('');
      L.push('Whether only the asked change was made is the reader\'s call from this list.');
      L.push('');
    }
  }
  return L.join('\n');
}

module.exports = { render, counts };
