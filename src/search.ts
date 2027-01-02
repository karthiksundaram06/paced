/** Finding a task again: by its name, its project, a step or its notes. */
import type { Project, Task } from './types';

/** Without capitals or accents, letter for letter, so a match can be marked in the original text. */
const fold = (s: string) => s.replace(/[\u00C0-\u024F]/g, (c) => c.normalize('NFD')[0]).toLowerCase();
const wordsOf = (query: string) => fold(query).split(/\s+/).filter(Boolean);

export interface Found {
  task: Task;
  /** The step or note it was found in, when the name doesn't show why. */
  line?: { kind: 'Step' | 'Note'; text: string };
}

/** Every task that has all the words, in any order, finished ones too. */
export function findTasks(tasks: Task[], projects: Project[], query: string): Found[] {
  const words = wordsOf(query);
  if (!words.length) return [];
  const out: Found[] = [];
  for (const task of tasks) {
    const name = fold(`${task.title}\n${projects.find((p) => p.id === task.projectId)?.name ?? ''}`);
    const inside = [
      ...(task.steps ?? []).map((s) => ({ kind: 'Step' as const, text: s.title })),
      ...(task.notes ?? '').split('\n').map((l) => ({ kind: 'Note' as const, text: l.trim() })),
    ];
    const elsewhere = words.filter((w) => !name.includes(w));
    if (!elsewhere.every((w) => inside.some((l) => fold(l.text).includes(w)))) continue;
    out.push({ task, ...(elsewhere.length && { line: inside.find((l) => fold(l.text).includes(elsewhere[0])) }) });
  }
  return out;
}

/** The text in pieces, the matching ones marked. */
export function marks(text: string, query: string): { text: string; on: boolean }[] {
  const folded = fold(text);
  const hit = new Array<boolean>(text.length).fill(false);
  for (const w of wordsOf(query)) for (let i = folded.indexOf(w); i >= 0; i = folded.indexOf(w, i + 1)) hit.fill(true, i, i + w.length);
  const out: { text: string; on: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = out[out.length - 1];
    if (last && last.on === hit[i]) last.text += text[i];
    else out.push({ text: text[i], on: hit[i] });
  }
  return out;
}
