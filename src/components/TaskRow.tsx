import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { duration, relative, stopwatch, when, whenIn } from '../format';
import { stepsDone } from '../repeat';
import { loggedSecNow } from '../scheduler';
import { useStore } from '../store';
import { useTheme } from '../theme';
import type { Found } from '../search';
import type { Task, TaskPlan } from '../types';
import { Icon, Progress, pressStyle, RoundButton, StatusPill, useReduceMotion } from '../ui';
import { flipProps } from '../flip';
import { CountdownPill } from './Countdown';
import { Marked } from './Marked';
import { TickCircle } from './TickCircle';

const behindText = (tp: TaskPlan) => `${duration(tp.behindMin ?? 0)} behind. ${duration(tp.perDayMin ?? 0)} a day gets it done`;
const overLimitText = (tp: TaskPlan) => `Only fits with ${duration(tp.overLimitMin ?? 0)} over your daily limit`;

/** Fits, but only just. */
export const tightText = (tp: TaskPlan, now: number) => `Not much room to spare${tp.startBy !== undefined ? `. Start by ${whenIn(tp.startBy, now)}` : ''}`;

/**
 * Task cards in the Tasks tab only speak up when something needs doing; the deadline itself is the
 * countdown pill, and Today / the task editor still show the full "due · done · start by" line.
 */
export function taskIssue(task: Task, tp: TaskPlan | undefined, now: number): string {
  if (!tp || task.done) return '';
  if (tp.deadline !== undefined && tp.deadline <= now) return 'Deadline passed. Mark it done, or set a new deadline.';
  if (tp.overrun) return `Used its ${duration(task.estimateMin)}. Open it to say how much longer.`;
  if (tp.status === 'behind') return `${behindText(tp)}`;
  if (tp.overLimitMin && tp.unscheduledMin === 0 && (tp.projectedFinish ?? 0) <= (tp.deadline ?? 0)) return `${overLimitText(tp)}`;
  if (tp.unscheduledMin > 0) return `${duration(tp.unscheduledMin)} doesn't fit in your free time`;
  if (tp.status === 'late' && tp.deadline !== undefined && tp.projectedFinish !== undefined)
    return `Would finish ${duration((tp.projectedFinish - tp.deadline) / 60000)} after the deadline`;
  return '';
}

/** One-line explanation of where a task stands: deadline, finish time, what to do. */
export function deadlineLine(task: Task, tp: TaskPlan | undefined, now: number): { text: string; tone: 'normal' | 'warn' | 'danger' } {
  if (!tp) return { text: '', tone: 'normal' };
  if (task.done) return { text: task.doneAt ? `Finished ${whenIn(task.doneAt, now)}` : 'Finished', tone: 'normal' };
  if (tp.deadline !== undefined && tp.deadline <= now) {
    return { text: `Deadline passed (${whenIn(tp.deadline, now)}). Mark it done, or set a new deadline.`, tone: 'danger' };
  }
  if (tp.overrun) {
    const due = tp.deadline ? `Due ${whenIn(tp.deadline, now)} · ` : '';
    return { text: `${due}used its ${duration(task.estimateMin)}, planned ${duration(tp.remainingMin)} more until you say otherwise`, tone: 'warn' };
  }
  if (tp.status === 'behind' && tp.deadline !== undefined) return { text: `Due ${whenIn(tp.deadline, now)} · ${behindText(tp)}`, tone: 'warn' };
  if (tp.overLimitMin && tp.unscheduledMin === 0 && tp.deadline !== undefined && (tp.projectedFinish ?? 0) <= tp.deadline) {
    const only = overLimitText(tp);
    return { text: `Due ${whenIn(tp.deadline, now)} · ${only[0].toLowerCase()}${only.slice(1)}`, tone: tp.status === 'late' ? 'danger' : 'warn' };
  }
  if (tp.unscheduledMin > 0) {
    const short = `${duration(tp.unscheduledMin)} doesn't fit in your free time`;
    return { text: tp.deadline ? `Due ${whenIn(tp.deadline, now)} · ${short}` : short, tone: 'danger' };
  }
  if (tp.deadline !== undefined && tp.projectedFinish !== undefined) {
    if (tp.status === 'late') {
      return {
        text: `Due ${whenIn(tp.deadline, now)} · you'd finish ${whenIn(tp.projectedFinish, now)}, ${duration((tp.projectedFinish - tp.deadline) / 60000)} late`,
        tone: 'danger',
      };
    }
    const startBy = tp.startBy !== undefined ? ` · start by ${whenIn(tp.startBy, now)}` : '';
    return {
      text: `Due ${whenIn(tp.deadline, now)} · done ${whenIn(tp.projectedFinish, now)}${startBy}`,
      tone: tp.status === 'tight' ? 'warn' : 'normal',
    };
  }
  if (tp.suggestedDeadline !== undefined && tp.projectedFinish !== undefined) {
    return { text: `Done ${whenIn(tp.projectedFinish, now)} · suggested deadline ${whenIn(tp.suggestedDeadline, now)}`, tone: 'normal' };
  }
  return { text: '', tone: 'normal' };
}

export function TaskRow({
  task,
  onPress,
  showProject = false,
  found,
}: {
  task: Task;
  onPress: () => void;
  showProject?: boolean;
  /** In search results: what was typed, and the step or note it was found in. */
  found?: { query: string; line: Found['line'] };
}) {
  const t = useTheme();
  const { plan, timer, now, projects, startTimer, stopTimer, setDone, settings } = useStore();
  const reduce = useReduceMotion();
  // Ticking: the check draws itself, then the row tucks away before the task moves to Finished.
  const [ticking, setTicking] = useState<boolean | null>(null);
  const [height, setHeight] = useState(0);
  const collapse = useRef(new Animated.Value(0)).current;
  const tickTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(tickTimer.current), []);
  useEffect(() => {
    setTicking(null);
    collapse.setValue(0);
  }, [task.done, collapse]);
  const toggleDone = () => {
    if (ticking !== null) return;
    const next = !task.done;
    if (reduce || !height) {
      setDone(task.id, next);
      return;
    }
    setTicking(next);
    tickTimer.current = setTimeout(() => {
      Animated.timing(collapse, { toValue: 1, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: false }).start(() => setDone(task.id, next));
    }, 520);
  };
  const checked = ticking ?? task.done;
  const tp = plan.tasks[task.id];
  const running = timer?.taskId === task.id;
  const logged = loggedSecNow(task, timer, now);
  const project = projects.find((p) => p.id === task.projectId);
  const issue = taskIssue(task, tp, now);
  const issueColor = tp && ['overrun', 'behind', 'tight'].includes(tp.status) ? t.caution : t.alarm;
  const progress = task.estimateMin > 0 ? logged / 60 / task.estimateMin : 0;
  const over = logged / 60 > task.estimateMin;
  const glide = found ? {} : flipProps(task.id); // search results change with every letter, so they don't glide

  return (
    <Animated.View
      {...glide}
      onLayout={(e) => ticking === null && setHeight(e.nativeEvent.layout.height)}
      style={
        ticking === null
          ? undefined
          : {
              overflow: 'hidden',
              opacity: collapse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              height: collapse.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }),
            }
      }
    >
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: running ? t.accent + '14' : t.card },
          pressStyle(pressed, reduce),
          // The running tint blends in and out (with the press feedback kept quick).
          Platform.OS === 'web' && !reduce
            ? ({ transitionProperty: 'transform, opacity, background-color', transitionDuration: '140ms, 140ms, 600ms' } as unknown as ViewStyle)
            : undefined,
        ]}
      >
        <Pressable hitSlop={10} onPress={toggleDone} accessibilityLabel={task.done ? 'Mark not done' : 'Mark done'} style={{ paddingTop: 1 }}>
          <TickCircle checked={checked} size={26} color={t.ok} ring={t.faint} />
        </Pressable>

        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {task.priority === 1 && !task.done && <Icon name="flag" size={13} color={t.alarm} />}
            <Text
              numberOfLines={2}
              style={{
                color: task.done ? t.faint : t.text,
                fontSize: 16,
                fontWeight: '600',
                textDecorationLine: task.done ? 'line-through' : 'none',
                flexShrink: 1,
              }}
            >
              <Marked text={task.title} query={found?.query} />
            </Text>
            {task.repeat && !task.done && <Icon name="repeat" size={14} color={t.faint} />}
          </View>

          {found?.line && (
            <Text numberOfLines={2} style={{ color: t.sub, fontSize: 14 }}>
              {found.line.kind}: <Marked text={found.line.text} query={found.query} />
            </Text>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8, rowGap: 4, flexWrap: 'wrap' }}>
            {!task.done && tp?.deadline !== undefined && <CountdownPill to={tp.deadline} />}
            {/* No pill means on track; a line below explains anything more than "Tight". */}
            {!task.done && tp && !issue && !['ok', 'no-deadline'].includes(tp.status) && <StatusPill status={tp.status} />}
            <Text style={{ color: over && !task.done ? t.caution : t.sub, fontSize: 13, fontVariant: ['tabular-nums'] }}>
              {running
                ? `${stopwatch(logged, settings.showSeconds !== false)} / ${duration(task.estimateMin)}`
                : task.done
                  ? logged >= 60
                    ? `Took ${duration(logged / 60)}, guessed ${duration(task.guessMin ?? task.estimateMin)}`
                    : 'Not tracked'
                  : tp?.overrun
                    ? `${duration(logged / 60)} tracked of ${duration(task.estimateMin)}`
                    : `${duration(tp?.remainingMin ?? task.estimateMin)} left of ${duration(task.estimateMin)}`}
            </Text>
            {!task.done && stepsDone(task) && (
              <Text style={{ color: t.sub, fontSize: 13 }}>
                {stepsDone(task)![0]} of {stepsDone(task)![1]} steps
              </Text>
            )}
            {showProject && project && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: project.color }} />
                <Text style={{ color: t.sub, fontSize: 13 }}>
                  <Marked text={project.name} query={found?.query} />
                </Text>
              </View>
            )}
          </View>

          {!!issue && <Text style={{ color: issueColor, fontSize: 13, lineHeight: 18 }}>{issue}</Text>}
          {!task.done && tp?.blocks[0] && !running && (
            <Text style={{ color: t.faint, fontSize: 12 }}>
              {tp.blocks[0].start - now < 60_000
                ? 'Next block: now'
                : `Next block ${when(tp.blocks[0].start, now)} (${relative(tp.blocks[0].start, now)})`}
            </Text>
          )}
          {!task.done && (
            <View style={{ marginTop: 4 }}>
              <Progress value={progress} color={over ? t.caution : project?.color} />
            </View>
          )}
        </View>

        {!task.done && (
          <RoundButton icon={running ? 'pause' : 'play'} filled={running} onPress={() => (running ? stopTimer() : startTimer(task.id))} />
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: 16 },
});
