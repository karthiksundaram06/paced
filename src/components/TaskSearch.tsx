import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { findTasks } from '../search';
import { useStore } from '../store';
import { useTheme } from '../theme';
import type { Project, Task } from '../types';
import { Button, ChipGroup, Icon, Muted, SectionTitle } from '../ui';
import { TaskRow } from './TaskRow';

/** What's typed, and where to look: everywhere, in one project, or in tasks without one. */
export interface Search {
  text: string;
  where: 'all' | 'other' | string;
}

const projectOf = (task: Task, projects: Project[]) => projects.find((p) => p.id === task.projectId);
export const isIn = (where: Search['where'], projectId?: string) => where === 'all' || where === (projectId ?? 'other');

/** Takes the place of the Open and Done buttons while you look for something. */
export function SearchBar({ search, onChange }: { search: Search; onChange: (s: Search | null) => void }) {
  const t = useTheme();
  const { projects, tasks } = useStore();
  const loose = tasks.some((x) => !projectOf(x, projects));
  return (
    <View style={{ gap: 10, marginBottom: 4 }}>
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          value={search.text}
          onChangeText={(text) => onChange({ ...search, text })}
          onKeyPress={(e) => e.nativeEvent.key === 'Escape' && onChange(null)}
          placeholder="Names, steps, notes"
          placeholderTextColor={t.faint}
          accessibilityLabel="Search tasks"
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          style={{ backgroundColor: t.card, color: t.text, fontSize: 16, paddingVertical: 11, paddingLeft: 38, paddingRight: 44, borderRadius: 12 }}
        />
        <View pointerEvents="none" style={{ position: 'absolute', left: 12 }}>
          <Icon name="search" size={18} color={t.faint} />
        </View>
        <Pressable
          onPress={() => onChange(null)}
          accessibilityRole="button"
          accessibilityLabel="Close search"
          style={{ position: 'absolute', right: 0, width: 44, height: 42, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="close" size={20} color={t.sub} />
        </Pressable>
      </View>
      {projects.length > 0 && (
        <ChipGroup
          options={[
            { key: 'all', label: 'All' },
            ...projects.map((p) => ({ key: p.id, label: p.name, color: p.color })),
            ...(loose ? [{ key: 'other', label: 'Other' }] : []),
          ]}
          value={search.where}
          onChange={(where) => onChange({ ...search, where })}
        />
      )}
    </View>
  );
}

/** What was found: open tasks first, finished ones under them, or a way to add it. */
export function SearchResults({
  search,
  sort,
  onOpenTask,
  onAdd,
}: {
  search: Search;
  sort: (tasks: Task[], done: boolean) => Task[];
  onOpenTask: (t: Task) => void;
  onAdd: (title: string, projectId?: string) => void;
}) {
  const { projects, tasks } = useStore();
  const text = search.text.trim();
  const look = (done: boolean) => {
    const here = tasks.filter((x) => x.done === done && isIn(search.where, projectOf(x, projects)?.id));
    return findTasks(sort(here, done), projects, text);
  };
  const [open, done] = [look(false), look(true)];
  const row = (f: (typeof open)[number]) => <TaskRow key={f.task.id} task={f.task} onPress={() => onOpenTask(f.task)} showProject found={{ query: text, line: f.line }} />;

  if (!open.length && !done.length) {
    const project = projects.find((p) => p.id === search.where);
    return (
      <View style={{ alignItems: 'center', gap: 14, paddingVertical: 32, paddingHorizontal: 16 }}>
        <Muted style={{ textAlign: 'center' }}>
          {`No task called “${text}”${project ? ` in ${project.name}` : ''}.`}
        </Muted>
        <Button title={`Add “${text}”`} icon="add" kind="soft" onPress={() => onAdd(text, project?.id)} />
      </View>
    );
  }
  return (
    <View style={{ gap: 8, marginTop: 4 }}>
      {open.map(row)}
      {done.length > 0 && <SectionTitle>Finished</SectionTitle>}
      {done.map(row)}
    </View>
  );
}
