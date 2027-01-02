import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AllDone } from '../components/AllDone';
import { CalendarSyncCard } from '../components/CalendarSyncCard';
import { SyncPill } from '../components/SyncPill';
import { TodayMark } from '../components/TodayMark';
import { WeekStrip } from '../components/WeekStrip';
import { CountdownBig, CountdownText, MainCountdown } from '../components/Countdown';
import { Screen } from '../components/Screen';
import { Answers, MoreTime } from '../components/MoreTime';
import { FiveCard, TinyStep } from '../components/FiveMinutes';
import { newStep, NextStep } from '../components/Steps';
import { UnsavedCard } from '../components/UnsavedCard';
import { deviceHasShortcuts } from '../platform';
import { taskIssue, tightText } from '../components/TaskRow';
import { clock, duration, longDate, relative, stopwatch, when, whenIn } from '../format';
import { comeBack, fiveStage, GOAL_MIN, isStuck, putOff as putOffOnceMore } from '../fiveMinutes';
import { longSession, putOffChoices } from '../pace';
import { nextStep, stepsDone } from '../repeat';
import { addDays, loggedSecNow, MIN, startOfDay, trackedTodaySec } from '../scheduler';
import { shortcutOutdated } from '../shortcutBridge';
import { IS_WEB, useStore } from '../store';
import { flipProps } from '../flip';
import { useTheme } from '../theme';
import type { Project, Task } from '../types';
import { Button, Card, Collapse, Empty, FloatingBar, Icon, Muted, Progress, RollText, RoundButton, SectionTitle, SlideIn } from '../ui';

type AgendaItem =
  | { kind: 'event'; start: number; end: number; title: string; color?: string }
  | { kind: 'block'; start: number; end: number; task: Task };

export function TodayScreen({
  onOpenTask,
  onOpenProject,
  onNewTask,
  onOpenGuide,
}: {
  onOpenTask: (t: Task) => void;
  onOpenProject: (p: Project) => void;
  onNewTask: () => void;
  onOpenGuide: () => void;
}) {
  const t = useTheme();
  const s = useStore();
  // "Moved to tomorrow · Undo" bar after "Not now"
  const [undo, setUndo] = useState<{ id: string; text: string; before?: number; count?: number } | null>(null);
  const [putOff, setPutOff] = useState<string | null>(null); // the task whose "Not now" choices are open
  // A "Just 5 minutes" that was stopped, and how long it ran: shown until you choose what's next.
  const [five, setFive] = useState<{ id: string; min: number } | null>(null);
  useEffect(() => {
    if (s.timer) setFive(null);
  }, [s.timer]);
  // Day picked in the week strip; the Schedule section shows that day.
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(Date.now()));
  // Picking another day slides its schedule in from that side; the Up next card slides in when its task changes.
  const lastDay = useRef(selectedDay);
  const dayDir = Math.sign(selectedDay - lastDay.current);
  useEffect(() => {
    lastDay.current = selectedDay;
  }, [selectedDay]);
  const settled = useRef(false);
  useEffect(() => {
    settled.current = true;
  }, []);
  useEffect(() => {
    if (!undo) return;
    const h = setTimeout(() => setUndo(null), 7000);
    return () => clearTimeout(h);
  }, [undo]);
  const { now, plan, tasks, projects, timer, busy, permission } = s;
  const taskById = new Map(tasks.map((x) => [x.id, x]));
  const projectColor = (task?: Task) => projects.find((p) => p.id === task?.projectId)?.color ?? t.accent;

  const dayStart = startOfDay(now);
  const dayEnd = addDays(dayStart, 1);
  const selEnd = addDays(selectedDay, 1);
  const isTodaySelected = selectedDay === dayStart;
  const agenda: AgendaItem[] = [
    ...busy
      .filter((b) => b.end > selectedDay && b.start < selEnd)
      .map((b) => ({ kind: 'event' as const, start: b.start, end: b.end, title: b.title ?? 'Busy', color: b.calendarColor })),
    ...plan.blocks
      .filter((b) => b.start >= selectedDay && b.start < selEnd && taskById.has(b.taskId))
      .map((b) => ({ kind: 'block' as const, start: b.start, end: b.end, task: taskById.get(b.taskId)! })),
  ].sort((a, b) => a.start - b.start);
  const selPlanned = agenda.filter((a) => a.kind === 'block').reduce((m, a) => m + (a.end - a.start) / MIN, 0);

  const plannedToday = plan.blocks.filter((b) => b.start < dayEnd).reduce((m, b) => m + (b.end - b.start) / MIN, 0);
  const remainingTotal = Object.values(plan.tasks).reduce((m, p) => m + (p.waiting ? 0 : p.remainingMin), 0);
  const runningTask = timer ? taskById.get(timer.taskId) : undefined;
  // A paused task keeps its card (with Resume) until it's finished or dismissed.
  const pausedTask = !runningTask && s.paused ? tasks.find((x) => x.id === s.paused && !x.done) : undefined;
  const activeTask = runningTask ?? pausedTask;
  const isRunning = !!runningTask;
  const nextBlock = plan.blocks.find((b) => b.end > now && taskById.has(b.taskId));
  const nextTask = nextBlock ? taskById.get(nextBlock.taskId) : undefined;

  // Out of estimate but not done: Paced asks how much longer (in the card itself when it's the current or next task).
  const overruns = tasks.filter((x) => plan.tasks[x.id]?.overrun && !((x.notBefore ?? 0) > now) && x.id !== activeTask?.id && (!!activeTask || x.id !== nextTask?.id));
  const forgotten = isRunning && longSession(timer, now);
  const elapsedMin = timer ? (now - timer.startedAt) / MIN : 0;
  const workedToday = tasks.reduce((m, x) => m + trackedTodaySec(x, timer, now), 0) / 60;
  const doneToday = tasks.filter((x) => x.done && (x.doneAt ?? 0) >= dayStart).length;
  const allDone = !tasks.some((x) => !x.done && !plan.tasks[x.id]?.waiting) && (doneToday > 0 || workedToday >= 1);
  const firstVisit = tasks.length === 0 && projects.length === 0 && s.deletedTasks.length === 0;
  const limit = s.settings.dailyMaxMin;
  const over = limit > 0 ? plannedToday + workedToday - limit : 0;
  const todayNote = over >= 5 ? `${duration(over)} over your limit` : workedToday >= 1 ? `${duration(workedToday)} done` : limit > 0 ? `of ${duration(limit)} at most` : ' ';
  const todayDone = !!nextBlock && nextBlock.start >= dayEnd && workedToday >= 5;

  const fiveDone = !isRunning && five && five.id === activeTask?.id ? five.min : undefined;
  const fiveKey = fiveDone !== undefined ? 'reached' : isRunning ? fiveStage(timer, now) : null;
  const enough = (task: Task) => {
    const until = comeBack(now, s.settings, plan.tasks[task.id]?.deadline);
    if (isRunning) s.stopTimer();
    s.dismissPaused();
    if (until === undefined) return;
    setUndo({ id: task.id, text: `${task.title}: ${whenIn(until, now)}` });
    s.updateTask(task.id, { notBefore: until });
  };
  const stuck = !!nextTask && isStuck(nextTask);

  const later = nextTask && !todayDone ? putOffChoices(now, s.settings, plan.tasks[nextTask.id]?.deadline) : [];

  // Every open deadline, tasks and projects, soonest (or overdue) first. The one in the big card above isn't repeated.
  const shownId = (activeTask ?? nextTask)?.id;
  type DeadlineItem = { key: string; title: string; deadline: number; color: string; detail: string; open: () => void };
  const deadlines: DeadlineItem[] = [
    ...tasks
      .filter((x) => !x.done && x.id !== shownId && plan.tasks[x.id]?.deadline !== undefined)
      .map((x) => {
        const tp = plan.tasks[x.id];
        return {
          key: `t-${x.id}`,
          title: x.title,
          deadline: tp.deadline!,
          color: projectColor(x),
          detail: `${when(tp.deadline!, now)} · ${duration(tp.remainingMin)} left`,
          open: () => onOpenTask(x),
        };
      }),
    ...projects
      .filter((p) => p.deadline !== undefined && (plan.projects[p.id]?.openTasks ?? 0) > 0)
      .map((p) => {
        const pp = plan.projects[p.id];
        return {
          key: `p-${p.id}`,
          title: p.name,
          deadline: p.deadline!,
          color: p.color,
          detail: `${when(p.deadline!, now)} · project, ${duration(pp.remainingMin)} left`,
          open: () => onOpenProject(p),
        };
      }),
  ].sort((a, b) => a.deadline - b.deadline);
  const [allDeadlines, setAllDeadlines] = useState(false);
  const FEW = 5;
  // Won't fit, or slipping. Overdue tasks and used-up estimates have their own cards.
  const attention = tasks
    .filter((x) => !x.done && x.id !== shownId && ['late', 'unscheduled', 'behind'].includes(plan.tasks[x.id]?.status))
    .sort((a, b) => (plan.tasks[a.id]?.deadline ?? Infinity) - (plan.tasks[b.id]?.deadline ?? Infinity));
  const clearBy = Object.values(plan.tasks).reduce((m, p) => (p.status !== 'done' ? Math.max(m, p.projectedFinish ?? 0) : m), 0);
  const overdue = tasks
    .filter((x) => !x.done && plan.tasks[x.id]?.status === 'overdue')
    .sort((a, b) => (plan.tasks[a.id]?.deadline ?? 0) - (plan.tasks[b.id]?.deadline ?? 0));

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title="Today"
        subtitle={longDate(now)}
        onRefresh={IS_WEB ? undefined : s.refreshBusy}
        refreshing={s.refreshing}
        onPull={IS_WEB && permission === 'granted' ? s.syncNow : undefined}
        center={<TodayMark />}
        right={IS_WEB && permission === 'granted' ? <SyncPill /> : undefined}
      >
        <WeekStrip selected={selectedDay} onSelect={setSelectedDay} />
        {IS_WEB && s.notice && !s.notice.ok && <CalendarSyncCard compact onOpenGuide={onOpenGuide} />}
        {shortcutOutdated(s.sync.shortcutVersion) && (
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="sync" color={t.accent} size={20} />
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', flex: 1 }}>Your shortcut is out of date</Text>
            </View>
            <Muted style={{ fontSize: 13 }}>Swap it for the new one to keep your calendar in sync. Your tasks stay as they are.</Muted>
            <Button title="Show me how" kind="soft" onPress={onOpenGuide} />
          </Card>
        )}
        {!IS_WEB && permission !== 'granted' && (
          <Card style={{ gap: 10, borderWidth: 1, borderColor: t.accent + '55' }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name="calendar" color={t.accent} size={22} />
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', flex: 1 }}>Connect your calendar</Text>
            </View>
            <Muted>
              Paced reads your events so it never plans work during a lecture or shift. It also adds your deadlines
              to a separate "Paced" calendar.
            </Muted>
            <Button title="Allow calendar access" icon="lock-open-outline" onPress={s.connectCalendar} />
            {permission === 'denied' && (
              <Text style={{ color: t.danger, fontSize: 13 }}>
                Access was denied. Turn it on in the iPhone Settings app → Paced → Calendars → Full Access.
              </Text>
            )}
          </Card>
        )}


        {s.restorable && s.restorable.length > 0 && (
          <Card style={{ gap: 10, borderWidth: 1, borderColor: t.accent + '66' }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="refresh-circle" color={t.accent} size={22} />
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', flex: 1 }}>Bring your tasks back?</Text>
            </View>
            <Muted style={{ fontSize: 13 }}>
              Paced is empty, but your Paced calendar still has {s.restorable.length} deadline{s.restorable.length === 1 ? '' : 's'}. Restoring adds each one
              back as a task with its deadline (time estimate set to 1 h; change it after).
            </Muted>
            {s.restorable.slice(0, 5).map((d, i) => (
              <Text key={i} numberOfLines={1} style={{ color: t.text, fontSize: 14 }}>
                {d.project ? '■ ' : '⚑ '}
                {d.title}
                <Text style={{ color: t.sub }}> · {when(d.deadline, now)}</Text>
              </Text>
            ))}
            {s.restorable.length > 5 && <Muted style={{ fontSize: 13 }}>and {s.restorable.length - 5} more</Muted>}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button title="Restore" icon="refresh" onPress={s.restoreFromCalendar} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="Not now" kind="secondary" onPress={s.dismissRestore} />
              </View>
            </View>
          </Card>
        )}

        {overdue.length > 0 && (
          <Card style={{ gap: 10, borderWidth: 1, borderColor: t.alarm + '55' }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="alert-circle" color={t.alarm} size={20} />
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', flex: 1 }}>Deadline passed</Text>
            </View>
            <Muted style={{ fontSize: 13 }}>Paced stopped planning these. Mark them done, or tap one to set a new deadline.</Muted>
            {overdue.slice(0, 4).map((x) => (
              <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable style={{ flex: 1 }} onPress={() => onOpenTask(x)} accessibilityLabel={`Open ${x.title}`}>
                  <Text numberOfLines={1} style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>
                    {x.title}
                  </Text>
                  <Text style={{ color: t.sub, fontSize: 12 }}>was due {whenIn(plan.tasks[x.id]?.deadline ?? now, now)}</Text>
                </Pressable>
                <Pressable
                  onPress={() => s.setDone(x.id, true)}
                  hitSlop={6}
                  accessibilityLabel={`Mark ${x.title} done`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.accent + '22', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}
                >
                  <Icon name="checkmark" size={16} color={t.accent} />
                  <Text style={{ color: t.accent, fontWeight: '700', fontSize: 14 }}>Done</Text>
                </Pressable>
              </View>
            ))}
            {overdue.length > 4 && <Muted style={{ fontSize: 13 }}>and {overdue.length - 4} more in Tasks</Muted>}
          </Card>
        )}

        {overruns.slice(0, 2).map((x) => (
          <Card key={x.id} style={{ gap: 10, borderWidth: 1, borderColor: t.caution + '55' }}>
            <Pressable onPress={() => onOpenTask(x)} accessibilityLabel={`Open ${x.title}`} style={{ gap: 2 }}>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }} numberOfLines={2}>
                {x.title}
              </Text>
              <Muted style={{ fontSize: 13 }}>Used its {duration(x.estimateMin)}. How much longer does it need?</Muted>
            </Pressable>
            <MoreTime onMore={(m) => s.needsMore(x.id, m)} onDone={() => s.setDone(x.id, true)} />
          </Card>
        ))}

        {/* Now / Up next */}
        <SlideIn
          key={activeTask ? `now-${activeTask.id}-${fiveKey ?? ''}` : nextBlock && nextTask ? `next-${nextTask.id}` : 'empty'}
          from={20}
          animate={settled.current}
        >
        {activeTask && fiveKey ? (
          <FiveCard
            task={activeTask}
            stopped={fiveDone}
            onStop={(min) => setFive({ id: activeTask.id, min })}
            onKeepGoing={() => (isRunning ? s.dropGoal() : s.startTimer(activeTask.id))}
            onEnough={() => enough(activeTask)}
          />
        ) : activeTask ? (
          <Card style={{ backgroundColor: t.accent, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ color: t.accentText, opacity: 0.8, fontWeight: '700', fontSize: 13, flex: 1 }}>
                {forgotten ? 'STILL WORKING ON IT?' : isRunning ? 'WORKING ON' : 'PAUSED'}
              </Text>
              {!isRunning && (
                <Pressable hitSlop={12} onPress={s.dismissPaused} accessibilityLabel="Close">
                  <Icon name="close" size={20} color={t.accentText} />
                </Pressable>
              )}
            </View>
            <Text style={{ color: t.accentText, fontSize: 20, fontWeight: '800' }} numberOfLines={2}>
              {activeTask.title}
            </Text>
            <Text style={{ color: t.accentText, fontSize: 44, fontWeight: '600', fontVariant: ['tabular-nums'], opacity: isRunning ? 1 : 0.75 }}>
              {isRunning ? stopwatch((now - timer!.startedAt) / 1000, s.settings.showSeconds !== false) : stopwatch(activeTask.loggedSec, s.settings.showSeconds !== false)}
            </Text>
            <Text style={{ color: t.accentText, opacity: 0.9 }}>
              {duration(loggedSecNow(activeTask, timer, now) / 60)} tracked of {duration(activeTask.estimateMin)} ·{' '}
              {plan.tasks[activeTask.id]?.remainingMin && !plan.tasks[activeTask.id]?.overrun
                ? `${duration(plan.tasks[activeTask.id].remainingMin)} left`
                : 'estimate reached'}
            </Text>
            <View style={{ marginVertical: 4 }}>
              <Progress value={loggedSecNow(activeTask, timer, now) / 60 / activeTask.estimateMin} color={t.accentText} />
            </View>
            {nextStep(activeTask) && (
              <NextStep
                step={nextStep(activeTask)!}
                count={stepsDone(activeTask)!}
                onTick={() => s.tickStep(activeTask.id, nextStep(activeTask)!.id)}
                color={t.accentText}
                sub={t.accentText}
              />
            )}
            {plan.tasks[activeTask.id]?.deadline !== undefined && (
              <View>
                <Text style={{ color: t.accentText, opacity: 0.8, fontWeight: '700', fontSize: 13 }}>
                  DEADLINE {when(plan.tasks[activeTask.id].deadline!, now).toUpperCase()}
                </Text>
                <CountdownText to={plan.tasks[activeTask.id].deadline!} style={{ color: t.accentText, fontSize: 22, fontWeight: '600' }} />
              </View>
            )}
            {forgotten ? (
              <View style={{ gap: 10 }}>
                <Text style={{ color: t.accentText, fontWeight: '600' }}>
                  The timer has been running for {duration(elapsedMin)}. How much of that was work?
                </Text>
                <Answers
                  onCard={t.accentText}
                  options={[
                    ...[30, 60, 120, 180].map((m) => ({ label: duration(m), onPress: () => s.fixTimer(m) })),
                    { label: 'All of it, still going', onPress: s.keepTimer, strong: true },
                  ]}
                />
              </View>
            ) : (
            <>
            {plan.tasks[activeTask.id]?.overrun && (
              <View style={{ gap: 8, marginTop: 2 }}>
                <Text style={{ color: t.accentText, fontWeight: '600' }}>Used its {duration(activeTask.estimateMin)}. How much longer?</Text>
                <MoreTime onCard={t.accentText} onMore={(m) => s.needsMore(activeTask.id, m)} />
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {isRunning ? (
                <Button title="Pause" icon="pause" kind="secondary" onPress={s.stopTimer} style={{ flex: 1 }} />
              ) : (
                <Button title="Resume" icon="play" kind="secondary" onPress={() => s.startTimer(activeTask.id)} style={{ flex: 1 }} />
              )}
              <Button title="Done" icon="checkmark" kind="secondary" onPress={() => s.setDone(activeTask.id, true)} style={{ flex: 1 }} />
            </View>
            </>
            )}
          </Card>
        ) : nextBlock && nextTask ? (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ color: t.sub, fontWeight: '700', fontSize: 13, flex: 1 }}>
                {nextBlock.start <= now + 5 * MIN
                  ? 'DO THIS NOW'
                  : todayDone
                    ? 'DONE FOR TODAY · NEXT UP'
                    : `UP NEXT · ${relative(nextBlock.start, now).toUpperCase()}`}
              </Text>
              {later.length > 0 && (
                <Pressable hitSlop={12} accessibilityRole="button" onPress={() => setPutOff(putOff === nextTask.id ? null : nextTask.id)}>
                  <Text style={{ color: t.accent, fontWeight: '700', fontSize: 14 }}>{putOff === nextTask.id ? 'Keep it' : 'Not now'}</Text>
                </Pressable>
              )}
            </View>
            <Collapse open={putOff === nextTask.id} style={{ gap: 10 }}>
              {stuck && !nextStep(nextTask) && (
                <>
                  <TinyStep
                    onPick={(title) => {
                      setPutOff(null);
                      s.updateTask(nextTask.id, { steps: [...(nextTask.steps ?? []), newStep(title)] });
                    }}
                  />
                  <Muted style={{ fontSize: 13 }}>Or come back to it</Muted>
                </>
              )}
              <Answers
                options={later.map((c) => ({
                  label: c.label,
                  onPress: () => {
                    setPutOff(null);
                    setUndo({ id: nextTask.id, text: `${nextTask.title}: ${whenIn(c.until, now)}`, before: nextTask.notBefore, count: nextTask.putOff });
                    s.updateTask(nextTask.id, putOffOnceMore(nextTask, c.until));
                  },
                }))}
              />
            </Collapse>
            <Pressable onPress={() => onOpenTask(nextTask)}>
              <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{nextTask.title}</Text>
            </Pressable>
            <Muted>
              {when(nextBlock.start, now)}–{clock(nextBlock.end)} ·{' '}
              {plan.tasks[nextTask.id]?.overrun ? 'a guess' : `${duration(plan.tasks[nextTask.id]?.remainingMin ?? 0)} left in total`}
            </Muted>
            {plan.tasks[nextTask.id]?.overrun ? (
              <View style={{ gap: 8, marginVertical: 2 }}>
                <Text style={{ color: t.caution, fontWeight: '600' }}>Used its {duration(nextTask.estimateMin)}. How much longer does it need?</Text>
                <MoreTime onMore={(m) => s.needsMore(nextTask.id, m)} onDone={() => s.setDone(nextTask.id, true)} />
              </View>
            ) : !t.calm && !['ok', 'no-deadline'].includes(plan.tasks[nextTask.id]?.status) ? (
              <Text style={{ color: ['late', 'unscheduled'].includes(plan.tasks[nextTask.id].status) ? t.danger : t.warn, fontWeight: '600', fontSize: 14 }}>
                {taskIssue(nextTask, plan.tasks[nextTask.id], now) || tightText(plan.tasks[nextTask.id], now)}
              </Text>
            ) : null}
            {nextStep(nextTask) && (
              <NextStep step={nextStep(nextTask)!} count={stepsDone(nextTask)!} onTick={() => s.tickStep(nextTask.id, nextStep(nextTask)!.id)} />
            )}
            {plan.tasks[nextTask.id]?.deadline !== undefined && (
              <MainCountdown tp={plan.tasks[nextTask.id]} to={plan.tasks[nextTask.id].deadline!} label={`Due ${whenIn(plan.tasks[nextTask.id].deadline!, now)}`} />
            )}
            {stuck && <Button title="Just 5 minutes" icon="play" kind="soft" onPress={() => s.startTimer(nextTask.id, GOAL_MIN)} style={{ marginTop: 4 }} />}
            {stuck ? (
              <Button title="Start timer" kind="plain" onPress={() => s.startTimer(nextTask.id)} style={{ paddingVertical: 4 }} />
            ) : (
              <Button title="Start timer" icon="play" kind="soft" onPress={() => s.startTimer(nextTask.id)} style={{ marginTop: 4 }} />
            )}
          </Card>
        ) : allDone ? (
          <AllDone tasks={doneToday} workedMin={workedToday} animate={settled.current} onNewTask={onNewTask} />
        ) : (
          <Card>
            {firstVisit ? (
              <Empty
                icon="flag-outline"
                title="What's due next?"
                body="Add one thing you have to hand in, with roughly how long it takes. Paced plans the work and tells you if you'll make it."
              />
            ) : (
              <Empty icon="sunny-outline" title="Nothing planned" body="Add a task with a time estimate and Paced will find time for it." />
            )}
            <Button title={firstVisit ? 'Add your first task' : 'Add a task'} icon="add" onPress={onNewTask} />
            {firstVisit && IS_WEB && deviceHasShortcuts() && (
              <Button title="I already use Paced: bring my tasks" kind="plain" onPress={s.syncNow} style={{ marginTop: 6 }} />
            )}
          </Card>
        )}
        </SlideIn>

        {attention.length > 0 && (
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
              <Icon name="alert-circle" color={t.caution} size={18} />
              <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>Needs attention</Text>
            </View>
            {attention.slice(0, 3).map((x, i) => (
              <Pressable
                key={x.id}
                onPress={() => onOpenTask(x)}
                accessibilityLabel={`Open ${x.title}`}
                style={{ paddingHorizontal: 14, paddingVertical: 10, gap: 2, borderTopWidth: i ? 0.5 : 0, borderTopColor: t.border }}
              >
                <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }} numberOfLines={1}>
                  {x.title}
                </Text>
                <Text style={{ color: plan.tasks[x.id].status === 'behind' ? t.caution : t.alarm, fontSize: 13 }}>{taskIssue(x, plan.tasks[x.id], now)}</Text>
              </Pressable>
            ))}
            {attention.length > 3 && <Muted style={{ fontSize: 13, paddingHorizontal: 14, paddingBottom: 12 }}>and {attention.length - 3} more in Tasks</Muted>}
          </Card>
        )}

        {/* Setup comes after what's due, one thing at a time: first keep the tasks safe, then the calendar. */}
        {IS_WEB && !firstVisit && !(s.notice && !s.notice.ok) && (
          <UnsavedCard
            onOpenGuide={onOpenGuide}
            otherwise={deviceHasShortcuts() && permission !== 'granted' ? <CalendarSyncCard compact onOpenGuide={onOpenGuide} /> : null}
          />
        )}

        {/* Load summary */}
        {remainingTotal > 0 && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Card style={{ flex: 1, padding: 14 }}>
              <Muted style={{ fontSize: 12 }}>Planned today</Muted>
              <RollText lineHeight={26} style={{ color: t.text, fontSize: 20, fontWeight: '600' }}>{duration(plannedToday)}</RollText>
              <Muted style={{ fontSize: 12 }}>{todayNote}</Muted>
            </Card>
            <Card style={{ flex: 1, padding: 14 }}>
              <Muted style={{ fontSize: 12 }}>Work left</Muted>
              <RollText lineHeight={26} style={{ color: t.text, fontSize: 20, fontWeight: '600' }}>{duration(remainingTotal)}</RollText>
              <Muted style={{ fontSize: 12 }}>{clearBy > 0 ? `all done ${whenIn(clearBy, now).replace(/ \d\d:\d\d$/, '')}` : ' '}</Muted>
            </Card>
          </View>
        )}

        {/* Agenda */}
        <SectionTitle
          right={
            !isTodaySelected ? (
              <Pressable hitSlop={8} onPress={() => setSelectedDay(dayStart)}>
                <Text style={{ color: t.accent, fontWeight: '700', fontSize: 13 }}>Back to today</Text>
              </Pressable>
            ) : undefined
          }
        >
          {isTodaySelected ? 'Schedule' : `Schedule · ${longDate(selectedDay + 12 * 3600_000)}`}
        </SectionTitle>
        <SlideIn key={selectedDay} from={dayDir * 28} animate={dayDir !== 0} style={{ gap: 10 }}>
        {!isTodaySelected && selPlanned > 0 && (
          <Muted style={{ paddingHorizontal: 4, marginTop: -4 }}>{duration(selPlanned)} of work planned</Muted>
        )}
        {agenda.length === 0 ? (
          <Muted style={{ paddingHorizontal: 4 }}>
            {isTodaySelected ? 'No events or work blocks left today.' : 'Nothing planned on this day.'}
          </Muted>
        ) : (
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {agenda.map((item, i) => {
              const past = item.end <= now;
              const live = item.start <= now && item.end > now;
              const isBlock = item.kind === 'block';
              const color = isBlock ? projectColor(item.task) : item.color ?? t.busy;
              return (
                <Pressable
                  key={`${item.kind}-${item.start}-${i}`}
                  disabled={!isBlock}
                  onPress={() => isBlock && onOpenTask(item.task)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 12,
                    paddingHorizontal: 14,
                    borderTopWidth: i ? 0.5 : 0,
                    borderTopColor: t.border,
                    opacity: past ? 0.45 : 1,
                    backgroundColor: live ? t.accent + '10' : 'transparent',
                  }}
                >
                  <View style={{ width: 48 }}>
                    <Text style={{ color: t.text, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{clock(item.start)}</Text>
                    <Text style={{ color: t.faint, fontSize: 12, fontVariant: ['tabular-nums'] }}>{clock(item.end)}</Text>
                  </View>
                  <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: color }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: isBlock ? t.text : t.sub, fontWeight: isBlock ? '700' : '500' }} numberOfLines={1}>
                      {isBlock ? item.task.title : item.title}
                    </Text>
                    <Text style={{ color: t.faint, fontSize: 12 }}>
                      {isBlock ? `Work block · ${duration((item.end - item.start) / MIN)}` : 'Calendar event'}
                      {live ? ' · now' : ''}
                    </Text>
                  </View>
                  {isBlock && !past && timer?.taskId !== item.task.id && (
                    <Pressable hitSlop={10} onPress={() => s.startTimer(item.task.id)}>
                      <Icon name="play-circle" size={28} color={color} />
                    </Pressable>
                  )}
                </Pressable>
              );
            })}
          </Card>
        )}
        </SlideIn>

        {/* Deadlines */}
        {deadlines.length > 0 && (
          <>
            <SectionTitle>Other deadlines</SectionTitle>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              {(allDeadlines || deadlines.length <= FEW + 1 ? deadlines : deadlines.slice(0, FEW)).map((d, i) => (
                <Pressable
                  key={d.key}
                  {...flipProps(d.key)}
                  onPress={d.open}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: i ? 0.5 : 0, borderTopColor: t.border }}
                >
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: d.color }} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }} numberOfLines={2}>
                      {d.title}
                    </Text>
                    <Muted style={{ fontSize: 13 }}>{d.detail}</Muted>
                  </View>
                  <CountdownBig short to={d.deadline} label={false} style={{ fontSize: 15 }} />
                </Pressable>
              ))}
              {deadlines.length > FEW + 1 && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setAllDeadlines((v) => !v)}
                  style={{ padding: 13, alignItems: 'center', borderTopWidth: 0.5, borderTopColor: t.border }}
                >
                  <Text style={{ color: t.accent, fontWeight: '700', fontSize: 14 }}>{allDeadlines ? 'Show fewer' : `Show all ${deadlines.length}`}</Text>
                </Pressable>
              )}
            </Card>
          </>
        )}
      </Screen>
      <View style={{ position: 'absolute', right: 20, bottom: 24 }}>
        <RoundButton icon="add" filled size={60} onPress={onNewTask} label="Add a task" />
      </View>
      {/* "Moved · Undo" slides up from the bottom and slips away after a few seconds */}
      <FloatingBar>
        {undo ? (
          <>
            <Icon name="time-outline" size={18} color={t.sub} />
            <Text style={{ color: t.text, flex: 1 }} numberOfLines={2}>
              {undo.text}
            </Text>
            <Pressable
              hitSlop={10}
              onPress={() => {
                s.updateTask(undo.id, { notBefore: undo.before, putOff: undo.count });
                setUndo(null);
              }}
            >
              <Text style={{ color: t.accent, fontWeight: '700', fontSize: 16 }}>Undo</Text>
            </Pressable>
          </>
        ) : null}
      </FloatingBar>
    </View>
  );
}
