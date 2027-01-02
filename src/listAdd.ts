/** A pasted list: one task per line, each read like a line you type ("ADM report Fri 17:00 3h"). */
import { parseQuick, type QuickTask } from './quickAdd';

export interface ListedTask extends QuickTask {
  /** Which line of the text it came from. */
  line: number;
}

const BULLET = /^(?:[-*+•◦▪▫‣·–—○●■□]|\(?\d{1,3}[.)])(?:\s+|$)/;
const BOX = /^(?:\[([ xX✓✔]?)\]|([☐☑☒✓✔✅])\uFE0F?)\s*/;

/** The line without its bullet, number or box; null when that box was ticked. */
function bare(line: string): string | null {
  let s = line.trim();
  for (;;) {
    const box = BOX.exec(s);
    if (box && ((box[1] ?? '').trim() || (box[2] && box[2] !== '☐'))) return null;
    const mark = box ?? BULLET.exec(s);
    if (!mark) return s;
    s = s.slice(mark[0].length);
  }
}

const isHeading = (s: string) => /:$/.test(s) || /^#{1,6}\s/.test(s);

export function parseList(text: string, now: number): ListedTask[] {
  const lines = text
    .split(/\r\n|[\n\r\u2028]/)
    .map((raw, line) => ({ line, text: bare(raw) }))
    .filter((x): x is { line: number; text: string } => !!x.text && /[\p{L}\p{N}]/u.test(x.text));
  return lines.filter((x) => lines.length === 1 || !isHeading(x.text)).map((x) => ({ ...parseQuick(x.text, now), line: x.line }));
}

/** The text without that line. */
export const cutLine = (text: string, line: number): string => text.split(/\r\n|[\n\r\u2028]/).filter((_, i) => i !== line).join('\n');
