import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { TaskRow } from '../components/TaskRow';
import { isIn, type Search, SearchBar, SearchResults } from '../components/TaskSearch';
import { confirmAction } from '../confirm';
import { duration, relative, when } from '../format';
import { paceText, realPace } from '../pace';
import { useStore } from '../store';
import { useTheme } from '../theme';
import type { Project, Task } from '../types';
import { blend, Card, ChipGroup, Collapse, Empty, Icon, Muted, Progress, RoundButton, StatusPill } from '../ui';

export function TasksScreen({
  onOpenTask,
  onNewTask,
  onOpenProject,
  onNewProject,
}: {
  onOpenTask: (t: Task) => void;
  onNewTask: (projectId?: string, title?: string) => void;
  onOpenProject: (p: Project) => void;
  onNewProject: () => void;
}) {
  const t = useTheme();
  const { tasks, projects, plan, now, deletedTasks, restoreTask, purgeTask, emptyDeleted } = useStore();
  const [doneTab, setShowDone] = useState(false);
  const [search, setSearch] = useState<Search | null>(null);
  const showDone = doneTab && !search;
  const [showDeleted, setShowDeleted] = useState(false);

  const visible = tasks.filter((x) => x.done === showDone);
  const sortTasks = (xs: Task[], done = showDone) =>
    done
      ? [...xs].sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
      : [...xs].sort((a, b) => {
          const fa = plan.tasks[a.id]?.blocks[0]?.start ?? Infinity;
          const fb = plan.tasks[b.id]?.blocks[0]?.start ?? Infinity;
          return fa - fb || a.createdAt - b.createdAt;
        });

  const groups: { project?: Project; tasks: Task[] }[] = [
    ...projects.map((p) => ({ project: p, tasks: sortTasks(visible.filter((x) => x.projectId === p.id)) })),
    { project: undefined, tasks: sortTasks(visible.filter((x) => !x.projectId || !projects.some((p) => p.id === x.projectId))) },
  ]
    .filter((g) => g.tasks.length > 0 || (g.project && !showDone))
    .filter((g) => !search || (!search.text.trim() && isIn(search.where, g.project?.id)));

  const pace = showDone ? realPace(tasks) : null;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title="Tasks"
        right={
          <Pressable onPress={onNewProject} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 6 }}>
            <Icon name="folder-open-outline" color={t.accent} size={20} />
            <Text style={{ color: t.accent, fontWeight: '700' }}>New project</Text>
          </Pressable>
        }
      >
        {search ? (
          <SearchBar search={search} onChange={setSearch} />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <ChipGroup
              options={[
                { key: 'open', label: `Open (${tasks.filter((x) => !x.done).length})` },
                { key: 'done', label: `Done (${tasks.filter((x) => x.done).length})` },
              ]}
              value={showDone ? 'done' : 'open'}
              onChange={(k) => setShowDone(k === 'done')}
              style={{ flex: 1 }}
            />
            {tasks.length > 0 && <RoundButton icon="search" size={36} onPress={() => setSearch({ text: '', where: 'all' })} label="Search tasks" />}
          </View>
        )}

        {!!search?.text.trim() && (
          <SearchResults
            search={search}
            sort={sortTasks}
            onOpenTask={onOpenTask}
            onAdd={(title, projectId) => {
              setSearch(null);
              setShowDone(false);
              onNewTask(projectId, title);
            }}
          />
        )}

        {pace && (
          <Card style={{ gap: 2 }}>
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>{paceText(pace)}</Text>
            <Muted style={{ fontSize: 13 }}>
              From your last {pace.count} finished tasks.{Math.abs(pace.ratio - 1) >= 0.15 ? ' New tasks offer the adjusted time.' : ''}
            </Muted>
          </Card>
        )}

        {groups.length === 0 && !search && (
          <Empty
            icon={showDone ? 'checkmark-done-outline' : 'list-outline'}
            title={showDone ? 'Nothing finished yet' : 'No tasks yet'}
            body={
              showDone
                ? 'Tasks you complete show up here with the time they took.'
                : 'Add a task and say roughly how long it takes. Paced works out when to do it and when it will be done.'
            }
          />
        )}

        {groups.map((g) => {
          const pp = g.project ? plan.projects[g.project.id] : undefined;
          return (
            <View key={g.project?.id ?? 'none'} style={{ gap: 8, marginTop: 8 }}>
              {g.project ? (
                <Pressable onPress={() => onOpenProject(g.project!)} style={{ paddingHorizontal: 4, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: g.project.color }} />
                    <Text style={{ color: t.text, fontSize: 18, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>
                      {g.project.name}
                    </Text>
                    {pp && pp.openTasks > 0 && !['ok', 'no-deadline'].includes(pp.status) && <StatusPill status={pp.status} />}
                    <View style={{ flex: 1 }} />
                    {!showDone && <RoundButton icon="add" size={30} onPress={() => onNewTask(g.project!.id)} color={g.project.color} />}
                  </View>
                  {pp && !showDone && (
                    <Text style={{ color: t.sub, fontSize: 13 }}>
                      {pp.openTasks === 0
                        ? 'No open tasks'
                        : `${duration(pp.remainingMin)} left` +
                          (pp.projectedFinish ? ` · done ${when(pp.projectedFinish, now)}` : '') +
                          (pp.deadline ? ` · due ${when(pp.deadline, now)}` : pp.suggestedDeadline ? ` · aim for ${when(pp.suggestedDeadline, now)}` : '')}
                    </Text>
                  )}
                  {pp && !showDone && pp.openTasks > 0 && pp.loggedMin > 0 && (
                    <Progress value={pp.totalEstimateMin ? pp.loggedMin / pp.totalEstimateMin : 0} color={g.project.color} />
                  )}
                </Pressable>
              ) : (
                <Text style={{ color: t.text, fontSize: 18, fontWeight: '800', paddingHorizontal: 4 }}>
                  {projects.length ? 'Other tasks' : showDone ? 'Finished' : 'All tasks'}
                </Text>
              )}
              {g.tasks.map((task) => (
                <TaskRow key={task.id} task={task} onPress={() => onOpenTask(task)} />
              ))}
            </View>
          );
        })}

        {deletedTasks.length > 0 && !search && (
          <View style={{ marginTop: 16 }}>
            <Pressable
              onPress={() => setShowDeleted((v) => !v)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 6 }}
            >
              <Icon
                name="chevron-forward"
                size={18}
                color={t.sub}
                style={{ transform: [{ rotate: showDeleted ? '90deg' : '0deg' }], ...(blend() ? ({ transitionProperty: 'transform', transitionDuration: '220ms' } as object) : {}) }}
              />
              <Icon name="trash-outline" size={18} color={t.sub} />
              <Text style={{ color: t.sub, fontSize: 16, fontWeight: '700', flex: 1 }}>Deleted ({deletedTasks.length})</Text>
            </Pressable>
            <Collapse open={showDeleted} style={{ gap: 8, paddingTop: 8 }}>
              <View style={{ backgroundColor: t.card, borderRadius: 16, overflow: 'hidden' }}>
                {deletedTasks.map((d, i) => (
                  <View
                    key={d.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: t.border }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: t.sub, fontSize: 15, textDecorationLine: 'line-through' }} numberOfLines={1}>
                        {d.title}
                      </Text>
                      <Text style={{ color: t.faint, fontSize: 12 }}>Deleted {relative(d.deletedAt!, now)}</Text>
                    </View>
                    <Pressable hitSlop={8} onPress={() => restoreTask(d.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Icon name="arrow-undo" size={16} color={t.accent} />
                      <Text style={{ color: t.accent, fontWeight: '700' }}>Restore</Text>
                    </Pressable>
                    <Pressable
                      hitSlop={8}
                      accessibilityLabel="Delete forever"
                      onPress={() => confirmAction('Delete forever?', d.title, 'Delete', () => purgeTask(d.id))}
                    >
                      <Icon name="close-circle" size={22} color={t.faint} />
                    </Pressable>
                  </View>
                ))}
                <Pressable
                  onPress={() => confirmAction('Empty Deleted?', 'These tasks will be gone for good.', 'Empty', emptyDeleted)}
                  style={{ padding: 14, borderTopWidth: 0.5, borderTopColor: t.border, alignItems: 'center' }}
                >
                  <Text style={{ color: t.danger, fontWeight: '700' }}>Empty Deleted</Text>
                </Pressable>
              </View>
              <Text style={{ color: t.faint, fontSize: 12, paddingHorizontal: 4 }}>Deleted tasks are removed for good after 30 days.</Text>
            </Collapse>
          </View>
        )}
      </Screen>

      <View style={{ position: 'absolute', right: 20, bottom: 24 }}>
        <RoundButton icon="add" filled size={60} onPress={() => onNewTask()} label="Add a task" />
      </View>
    </View>
  );
}
