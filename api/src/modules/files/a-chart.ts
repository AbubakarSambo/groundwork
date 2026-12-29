/**
 * A CHART, ONE SHAPE FOR EVERY FILE (the report style, D-045). A point made with figures is shown as a chart, the way a consulting report
 * shows it: horizontal bars, one per thing, the figure written at the end of each bar, no grid and no axis of numbers to read across. A
 * chart is only ever drawn from a table the file already holds, or from counts it already makes, so a chart and its table cannot disagree.
 *
 *   aChartOfATable    the chart a table's own rows make, where it has a column of names and columns that are all figures
 *   theCountsOf       how many rows of a list fall under each value of one column, said as a sentence too
 *   aChartSpace       the chart as DrawingML, the one chart part Word, PowerPoint and Excel each read; in Excel it reads the sheet's cells
 */

/** Horizontal bars: one category per row, one series per column of figures. */
export interface AChart {
  /** The chart's point as a sentence, written above it. Empty where a heading above already says it. */
  title: string;
  categories: string[];
  series: { name: string; values: number[] }[];
}

/** A figure written as a number: 1,250,000, -40, (500), ₦3,000.50. Anything else, such as "2.4 million" or a date, is not a figure. */
export function asAFigure(x: unknown): number | null {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  const m = /^(\()?\s*(-)?\s*[₦$£€]?\s*(-)?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(\))?$/.exec(String(x ?? '').trim());
  if (!m || !!m[1] !== !!m[6]) return null;
  const n = Number(`${m[4].replace(/,/g, '')}${m[5] ?? ''}`);
  return m[1] || m[2] || m[3] ? -n : n;
}

/** The most series a chart carries: more bars per thing than this cannot be read. */
const MOST_SERIES = 3;
/** The most things a chart carries. A longer table is read as a table. */
export const MOST_CATEGORIES = 12;

/**
 * Which of a table's columns a chart is drawn from: its first column that is not all figures names each bar, and every column that is all
 * figures is a series. None where the table has fewer than two rows, more than a chart can hold, nothing to name its bars, or no figures.
 */
export function theChartColumns(columns: string[], rows: (string | number)[][]): { label: number; values: number[] } | null {
  if (rows.length < 2 || rows.length > MOST_CATEGORIES) return null;
  const allFigures = (c: number) => rows.every((r) => asAFigure(r[c]) !== null);
  const label = columns.findIndex((_, c) => !allFigures(c));
  const values = columns.map((_, c) => c).filter((c) => c !== label && allFigures(c)).slice(0, MOST_SERIES);
  if (label < 0 || !values.length) return null;
  if (values.every((c) => rows.every((r) => asAFigure(r[c]) === 0))) return null;
  return { label, values };
}

export function aChartOfATable(title: string, columns: string[], rows: (string | number)[][]): AChart | null {
  const at = theChartColumns(columns, rows);
  if (!at) return null;
  return {
    title,
    categories: rows.map((r) => String(r[at.label] ?? '')),
    series: at.values.map((c) => ({ name: columns[c], values: rows.map((r) => asAFigure(r[c]) ?? 0) })),
  };
}

/** True where every column of the table is either the column that names the bars or a column the chart shows: the chart says it all. */
export function theChartSaysAllOf(columns: string[], rows: (string | number)[][]): boolean {
  const at = theChartColumns(columns, rows);
  return !!at && columns.every((_, c) => c === at.label || at.values.includes(c));
}

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const many = (n: number) => (n >= 0 && n <= 10 ? SMALL[n] : String(n));

/**
 * How many rows fall under each value of one column, in the order the values first come, the sentence that says them all ("Of the five
 * matters, two are Open, one is Blocked.") and the point they make. The counts sheet of a register and the chart in its report read the same counts.
 */
export function theCountsOf(rows: (string | number)[][], by: number, noun: { one: string; many: string; of: string }): { values: [string, number][]; said: string; point: string } {
  const said = (x: (string | number)[]) => String(x[by] ?? '').trim();
  const values = [...new Set(rows.map(said).filter(Boolean))].map((v) => [v, rows.filter((x) => said(x) === v).length] as [string, number]);
  const total = rows.length;
  return {
    values,
    said: `Of the ${many(total)} ${total === 1 ? noun.one : noun.many}${noun.of ? ` ${noun.of}` : ''}, ${values.map(([v, k]) => `${many(k)} ${k === 1 ? 'is' : 'are'} ${v}`).join(', ')}.`,
    /* The point of the counts, as a chart's title says it: the biggest group, "Two of the five matters on the register are open". */
    point: ((top) => (top ? `${(top[1] === total ? (total === 2 ? 'Both' : 'All') : many(top[1])).replace(/^./, (x) => x.toUpperCase())} of the ${many(total)} ${total === 1 ? noun.one : noun.many}${noun.of ? ` ${noun.of}` : ''} ${top[1] === 1 ? 'is' : 'are'} ${top[0].replace(/^\p{Lu}(?!\p{Lu})/u, (x) => x.toLowerCase())}.` : ''))([...values].sort((a, b) => b[1] - a[1])[0]),
  };
}

/** The chart of a list's counts, where it has at least two values to set side by side. */
export function aChartOfTheCounts(title: string, counts: [string, number][], name = 'How many'): AChart | null {
  if (counts.length < 2) return null;
  return { title, categories: counts.map(([v]) => v), series: [{ name, values: counts.map(([, k]) => k) }] };
}

/* ------------------------------------------------------------------ DrawingML */

const esc = (s: string) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The colours of the series: a deep blue, then two lighter ones, as a consulting chart uses. */
export const SERIES_COLOURS = ['1F3A5F', '6E8BA8', 'B9C6D3'];
export const CHART_NS = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
export const CHART_TYPE = 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml';
export const CHART_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart';

/** Where an Excel chart reads its cells: the categories' range, and each series' range and the cell of its name. */
export interface TheCellsOfAChart { categories: string; series: { values: string; name: string }[] }

const formatOf = (xs: number[]) => (xs.every(Number.isInteger) ? '#,##0' : '#,##0.00');
const text = (size: number, colour: string) =>
  `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${size}" b="0"><a:solidFill><a:srgbClr val="${colour}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="en-GB"/></a:p></c:txPr>`;

/**
 * The chart part. With `cells` (Excel), each series reads the sheet's cells and keeps their values beside them, so a preview shows it before
 * Excel works it out; without them (Word, PowerPoint), the values are written into the chart itself.
 */
export function aChartSpace(chart: AChart, cells?: TheCellsOfAChart): string {
  const n = chart.categories.length;
  const strings = (xs: string[]) => `<c:ptCount val="${xs.length}"/>${xs.map((x, i) => `<c:pt idx="${i}"><c:v>${esc(x)}</c:v></c:pt>`).join('')}`;
  const numbers = (xs: number[]) => `<c:formatCode>General</c:formatCode><c:ptCount val="${xs.length}"/>${xs.map((x, i) => `<c:pt idx="${i}"><c:v>${x}</c:v></c:pt>`).join('')}`;
  const cat = cells ? `<c:strRef><c:f>${esc(cells.categories)}</c:f><c:strCache>${strings(chart.categories)}</c:strCache></c:strRef>` : `<c:strLit>${strings(chart.categories)}</c:strLit>`;
  const ser = chart.series.map((s, i) => {
    const name = cells ? `<c:strRef><c:f>${esc(cells.series[i].name)}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${esc(s.name)}</c:v></c:pt></c:strCache></c:strRef>` : `<c:v>${esc(s.name)}</c:v>`;
    const val = cells ? `<c:numRef><c:f>${esc(cells.series[i].values)}</c:f><c:numCache>${numbers(s.values)}</c:numCache></c:numRef>` : `<c:numLit>${numbers(s.values)}</c:numLit>`;
    return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx>${name}</c:tx><c:spPr><a:solidFill><a:srgbClr val="${SERIES_COLOURS[i % SERIES_COLOURS.length]}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>`
      + `<c:dLbls><c:numFmt formatCode="${formatOf(s.values)}" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${text(1000, '1F1A14')}<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`
      + `<c:cat>${cat}</c:cat><c:val>${val}</c:val></c:ser>`;
  }).join('');
  const rule = '<c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="BFC7D2"/></a:solidFill></a:ln></c:spPr>';
  /* One series has no legend, so what its figures are is said above its bars, small, as a chart's unit is. */
  const only = chart.series.length === 1 ? chart.series[0].name : '';
  const unit = only ? `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1000" b="0"><a:solidFill><a:srgbClr val="5B6472"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="en-GB" sz="1000" b="0"><a:solidFill><a:srgbClr val="5B6472"/></a:solidFill></a:rPr><a:t>${esc(only)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>` : '';
  const legend = chart.series.length > 1 ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${text(1000, '4E4236')}</c:legend>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="${CHART_NS}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/>`
    + `<c:chart>${unit}<c:autoTitleDeleted val="${unit ? 0 : 1}"/><c:plotArea><c:layout/><c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser}<c:gapWidth val="${n > 6 ? 40 : 70}"/><c:axId val="501"/><c:axId val="502"/></c:barChart>`
    + `<c:catAx><c:axId val="501"/><c:scaling><c:orientation val="maxMin"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/>${rule}${text(1000, '1F1A14')}<c:crossAx val="502"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`
    + `<c:valAx><c:axId val="502"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="1"/><c:axPos val="t"/><c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="501"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`
    + `<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr></c:plotArea>${legend}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>`
    + `<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${text(1000, '1F1A14')}</c:chartSpace>`;
}

/** How tall a chart is drawn, in inches: room for each bar, and for the legend where there is one. */
export const theChartHeightInches = (chart: AChart) => Math.min(6, 0.6 + chart.categories.length * (0.28 + 0.14 * chart.series.length) + (chart.series.length > 1 ? 0.35 : 0));
