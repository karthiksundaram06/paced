import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { clock, duration, longDate, when, whenIn } from '../format';
import { buildPlan, loggedSecNow } from '../scheduler';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { ruleOf, saveRule } from '../repeat';
import type { Priority, Step, Task } from '../types';
import { blend, Button, ChipGroup, Collapse, FieldLabel, Icon, RoundButton, Sheet, StatusPill } from '../ui';
import { parseList } from '../listAdd';
import { parseQuick } from '../quickAdd';
import { adjustedEstimate, editTask, paceText, realPace } from '../pace';
import { DeadlineField } from './DeadlineField';
import { ListAdd } from './ListAdd';
import { Answers, MoreTime } from './MoreTime';
import { RepeatField, type Repeats } from './RepeatField';
import { StepsField } from './Steps';
import { deadlineLine } from './TaskRow';

const ESTIMATES = [15, 30, 60, 90, 120, 180, 300, 480];

export function TaskEditor({
  visible,
  task,
  defaultProjectId,
  initialTitle,
  deadlineFirst = false,
  onClose,
}: {
  visible: boolean;
  task: Task | null;
  defaultProjectId?: string;
  /** New task: start with this name (shared from another app). */
  initialTitle?: string;
  /** New task from the share sheet: the deadline picker comes right under the name. */
  deadlineFirst?: boolean;
  onClose: () => void;
}) {
  const t = useTheme();
  const store = useStore();
  const { projects, tasks, busy, settings, timer, now } = store;

  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState<string | undefined>();
  const [estimateMin, setEstimate] = useState(60);
  // Your own guess, once the estimate has been adjusted to your real pace.
  const [guessMin, setGuess] = useState<number | undefined>();
  const setEstimateMin = (v: number | ((m: number) => number)) => {
    setEstimate(v);
    setGuess(undefined);
  };
  const [deadline, setDeadline] = useState<number | undefined>();
  const [priority, setPriority] = useState<Priority>(2);
  const [notes, setNotes] = useState('');
  const [repeats, setRepeats] = useState<Repeats>({});
  const [steps, setSteps] = useState<Step[]>([]);
  const [more, setMore] = useState(false);

  // New task: "ADM report Fri 17:00 3h" fills in the deadline and time as you type.
  const [asTyped, setAsTyped] = useState(false);
  const quick = useMemo(() => (task || asTyped ? { title: title.trim() } : parseQuick(title, Math.floor(now / 60000) * 60000)), [task, asTyped, title, now]);
  const read = quick.deadline !== undefined || quick.estimateMin !== undefined;
  const typeTitle = (text: string) => {
    setTitle(text);
    if (task || asTyped) return;
    const next = parseQuick(text, now);
    if (next.deadline !== quick.deadline) setDeadline(next.deadline);
    if (next.estimateMin !== quick.estimateMin) setEstimateMin(next.estimateMin ?? 60);
  };
  const keepAsTyped = () => {
    setAsTyped(true);
    if (quick.deadline !== undefined) setDeadline(undefined);
    if (quick.estimateMin !== undefined) setEstimateMin(60);
  };

  // New task: a whole list instead, one task per line.
  const [list, setList] = useState<string | null>(null);
  const [open, setOpen] = useState(visible);
  if (open !== visible) {
    setOpen(visible);
    if (visible) setList(null);
  }
  const listed = useMemo(() => (list === null ? [] : parseList(list, Math.floor(now / 60000) * 60000)), [list, now]);
  const addList = () => {
    for (const x of listed) store.addTask({ title: x.title, projectId, estimateMin: x.estimateMin ?? 60, deadline: x.deadline, priority: 2 });
    onClose();
  };
  // Several lines pasted in the name box are a list too. (A one-line box would string them together.)
  const titleBox = useRef<React.ComponentRef<typeof TextInput>>(null);
  const canList = visible && !task && !title && list === null;
  useEffect(() => {
    if (Platform.OS !== 'web' || !canList) return;
    const onPaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (e.target !== (titleBox.current as unknown) || parseList(text, Date.now()).length < 2) return;
      e.preventDefault();
      setList(text);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [canList]);

  useEffect(() => {
    if (!visible) return;
    setAsTyped(false);
    setTitle(task?.title ?? initialTitle ?? '');
    const given = task ? undefined : parseQuick(initialTitle ?? '', now); // a name that came with a date or a time
    setProjectId(task ? task.projectId : defaultProjectId);
    setEstimate(task?.estimateMin ?? given?.estimateMin ?? 60);
    setGuess(task?.guessMin);
    setDeadline(task?.deadline ?? given?.deadline);
    setPriority(task?.priority ?? 2);
    setNotes(task?.notes ?? '');
    setRepeats(task?.rule && ruleOf(task) === task.rule ? { rule: task.rule } : { repeat: task?.repeat });
    setSteps(task?.steps ?? []);
    // Everything beyond name, time, deadline and project stays folded away until it's used.
    setMore(!!task && (!!task.repeat || !!task.steps?.length || !!task.notes || task.priority !== 2));
  }, [visible, task?.id, initialTitle]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live preview: plan with this draft included.
  const preview = useMemo(() => {
    if (!visible) return null;
    const draftId = task?.id ?? '__draft__';
    const at = Date.now();
    const start: Task = task ?? { id: draftId, title: '', estimateMin, loggedSec: 0, priority, done: false, createdAt: at, base: { at, min: 0 } };
    const draft = editTask(start, { title: title || 'New task', projectId, estimateMin, deadline, priority }, at);
    const others = tasks.filter((x) => x.id !== draftId);
    const plan = buildPlan({ tasks: [...others, draft], projects, busy, settings, timer, now: Math.floor(now / 60000) * 60000 });
    return { draft, tp: plan.tasks[draftId] };
  }, [visible, task, title, projectId, estimateMin, deadline, priority, tasks, projects, busy, settings, timer, now]);

  const repeating = !deadline ? { repeat: undefined, rule: undefined } : repeats.rule ? saveRule(repeats.rule, deadline) : { repeat: repeats.repeat, rule: undefined };
  const save = () => {
    const clean = quick.title;
    if (!clean) return;
    const cleanSteps = steps.map((x) => ({ ...x, title: x.title.trim() })).filter((x) => x.title);
    const data = { title: clean, projectId, estimateMin, guessMin, deadline, priority, notes: notes.trim() || undefined, steps: cleanSteps.length ? cleanSteps : undefined, ...repeating };
    if (task) store.updateTask(task.id, data);
    else store.addTask(data);
    onClose();
  };

  const confirmDelete = () => {
    if (!task) return;
    // Goes to Tasks → Deleted, where it can be restored, so no confirmation needed.
    store.deleteTask(task.id);
    onClose();
  };

  const dirty =
    visible &&
    (task
      ? title !== task.title ||
        projectId !== task.projectId ||
        estimateMin !== task.estimateMin ||
        deadline !== task.deadline ||
        priority !== task.priority ||
        repeating.repeat !== task.repeat ||
        (!!repeats.rule && JSON.stringify(repeating.rule) !== JSON.stringify(task.rule)) ||
        JSON.stringify(steps) !== JSON.stringify(task.steps ?? []) ||
        notes !== (task.notes ?? '')
      : !!title.trim() || !!steps.length || !!repeating.repeat || !!notes.trim() || deadline !== undefined || estimateMin !== 60 || priority !== 2 || projectId !== defaultProjectId);

  const logged = task ? loggedSecNow(task, timer, now) / 60 : 0;
  // Offered on tasks you haven't started: later the estimate follows what's really left.
  const pace = useMemo(() => (visible ? realPace(tasks, projectId) : null), [visible, tasks, projectId]);
  const better = logged > 0 || guessMin !== undefined ? null : adjustedEstimate(estimateMin, pace);
  const line = preview ? deadlineLine(preview.draft, preview.tp, now) : null;

  if (list !== null)
    return (
      <Sheet visible={visible} title="New tasks" onClose={onClose} onSave={addList} saveLabel={listed.length ? `Add ${listed.length}` : 'Add'} saveDisabled={!listed.length} dirty={!!list.trim()}>
        <ListAdd text={list} items={listed} projectId={projectId} onText={setList} onProject={setProjectId} />
      </Sheet>
    );
  return (
    <Sheet visible={visible} title={task ? 'Edit task' : 'New task'} onClose={onClose} onSave={save} saveDisabled={!title.trim()} dirty={dirty}>
      <TextInput
        ref={titleBox}
        value={title}
        onChangeText={typeTitle}
        placeholder="What needs doing?"
        placeholderTextColor={t.faint}
        autoFocus={!task && !initialTitle}
        returnKeyType="done"
        style={{ backgroundColor: t.card, color: t.text, fontSize: 18, fontWeight: '600', padding: 14, borderRadius: 14 }}
      />

      {!task && (read || !title) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, marginTop: -4 }}>
          {read ? (
            <>
              <Text style={{ color: t.text, fontSize: 14, flex: 1 }} numberOfLines={2}>
                <Text style={{ fontWeight: '700' }}>{quick.title}</Text>
                {quick.deadline !== undefined && deadline !== undefined ? ` · ${longDate(deadline)}, ${clock(deadline)}` : ''}
                {quick.estimateMin !== undefined ? ` · ${duration(estimateMin)}` : ''}
              </Text>
              <Pressable hitSlop={10} accessibilityRole="button" onPress={keepAsTyped}>
                <Text style={{ color: t.accent, fontWeight: '700', fontSize: 14 }}>Keep as typed</Text>
              </Pressable>
            </>
          ) : (
            <View style={{ gap: 3 }}>
              <Text style={{ color: t.sub, fontSize: 13 }}>Type it in one line: ADM report Fri 17:00 3h</Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                <Text style={{ color: t.sub, fontSize: 13 }}>or</Text>
                <Pressable hitSlop={12} accessibilityRole="button" onPress={() => setList('')}>
                  <Text style={{ color: t.accent, fontSize: 13, fontWeight: '700' }}>paste a list</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      )}

      {deadlineFirst && <DeadlineField value={deadline} onChange={setDeadline} label="When is it due?" expanded />}

      {preview?.tp && (
        <View style={{ backgroundColor: t.accent + '14', borderRadius: 14, padding: 14, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="sparkles" size={16} color={t.accent} />
            <Text style={{ color: t.accent, fontWeight: '700' }}>Paced's estimate</Text>
            <StatusPill status={preview.tp.status} />
          </View>
          <Text style={{ color: t.text, fontSize: 15 }}>
            {preview.tp.overrun
              ? `Used its ${duration(estimateMin)}. ${duration(preview.tp.remainingMin)} more planned`
              : preview.tp.remainingMin > 0
                ? `${duration(preview.tp.remainingMin)} of work`
                : 'No work left on the estimate'}
            {preview.tp.projectedFinish && preview.tp.remainingMin > 0 ? `, done ${whenIn(preview.tp.projectedFinish, now)}` : ''}
          </Text>
          {preview.tp.suggestedDeadline && (
            <Text style={{ color: t.text, fontSize: 15 }}>
              Suggested deadline: <Text style={{ fontWeight: '700' }}>{when(preview.tp.suggestedDeadline, now)}</Text>
            </Text>
          )}
          {preview.tp.overrun && (
            <View style={{ gap: 8, marginVertical: 4 }}>
              <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>How much longer does it need?</Text>
              <MoreTime onMore={(m) => setEstimateMin(Math.ceil(logged) + m)} />
            </View>
          )}
          {task?.notBefore !== undefined && task.notBefore > now && !task.done && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ color: t.text, fontSize: 15, flex: 1 }}>Put off until {whenIn(task.notBefore, now)}</Text>
              <Answers options={[{ label: 'Plan it now', onPress: () => store.updateTask(task.id, { notBefore: undefined }) }]} />
            </View>
          )}
          {!!line?.text && preview.tp.deadline !== undefined && !preview.tp.overrun && <Text style={{ color: t.sub, fontSize: 13 }}>{line.text}</Text>}
          {preview.tp.blocks.length > 0 && (
            <Text style={{ color: t.sub, fontSize: 13 }}>
              {preview.tp.blocks.length} work block{preview.tp.blocks.length > 1 ? 's' : ''}, first {whenIn(preview.tp.blocks[0].start, now)}
            </Text>
          )}
          {preview.tp.suggestedDeadline && !deadline && (
            <Button title="Use suggested deadline" kind="plain" icon="flag-outline" onPress={() => setDeadline(preview.tp.suggestedDeadline)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0, paddingVertical: 4 }} />
          )}
        </View>
      )}

      <View>
        <FieldLabel>How long will it take?</FieldLabel>
        <View style={{ backgroundColor: t.card, borderRadius: 14, padding: 14, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <RoundButton icon="remove" onPress={() => setEstimateMin((m) => Math.max(5, m - 15))} />
            <Text style={{ color: t.text, fontSize: 28, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{duration(estimateMin)}</Text>
            <RoundButton icon="add" onPress={() => setEstimateMin((m) => m + 15)} />
          </View>
          <ChipGroup options={ESTIMATES.map((m) => ({ key: m, label: duration(m) }))} value={estimateMin} onChange={setEstimateMin} />
          {pace && better !== null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ color: t.sub, fontSize: 13, flex: 1 }}>{paceText(pace)}.</Text>
              <Answers
                options={[
                  {
                    label: `Plan ${duration(better)}`,
                    onPress: () => {
                      setGuess(estimateMin);
                      setEstimate(better);
                    },
                  },
                ]}
              />
            </View>
          )}
          {guessMin !== undefined && logged === 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ color: t.sub, fontSize: 13, flex: 1 }}>Your {duration(guessMin)} guess, at your real pace.</Text>
              <Answers options={[{ label: `Back to ${duration(guessMin)}`, onPress: () => setEstimateMin(guessMin) }]} />
            </View>
          )}
        </View>
      </View>

      {!deadlineFirst && <DeadlineField value={deadline} onChange={setDeadline} />}

      {projects.length > 0 && (
        <View>
          <FieldLabel>Project</FieldLabel>
          <ChipGroup
            options={[{ key: '', label: 'None' }, ...projects.map((p) => ({ key: p.id, label: p.name, color: p.color }))]}
            value={projectId ?? ''}
            onChange={(k) => setProjectId(k || undefined)}
          />
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => setMore((v) => !v)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 6 }}
      >
        <Icon
          name="chevron-forward"
          size={18}
          color={t.accent}
          style={{ transform: [{ rotate: more ? '90deg' : '0deg' }], ...(blend() ? ({ transitionProperty: 'transform', transitionDuration: '220ms' } as object) : {}) }}
        />
        <Text style={{ color: t.accent, fontSize: 16, fontWeight: '700' }}>Steps, repeat, priority, notes</Text>
      </Pressable>
      <Collapse open={more} style={{ gap: 16 }}>
      <View>
        <FieldLabel>Steps</FieldLabel>
        <StepsField steps={steps} onChange={setSteps} />
      </View>

      <RepeatField
        value={repeats}
        deadline={deadline}
        onChange={(next, due) => {
          setRepeats(next);
          setDeadline(due);
        }}
      />

      <View>
        <FieldLabel>Priority</FieldLabel>
        <ChipGroup
          options={[
            { key: 1 as Priority, label: 'High', color: t.calm ? undefined : t.danger },
            { key: 2 as Priority, label: 'Normal' },
            { key: 3 as Priority, label: 'Low', color: t.faint },
          ]}
          value={priority}
          onChange={setPriority}
        />
        <Text style={{ color: t.faint, fontSize: 12, marginTop: 6 }}>Deadlines come first; priority breaks ties.</Text>
      </View>

      <TextInput
        value={notes}
        onChangeText={setNotes}
        placeholder="Notes"
        placeholderTextColor={t.faint}
        multiline
        style={{ backgroundColor: t.card, color: t.text, fontSize: 15, padding: 14, borderRadius: 14, minHeight: 80, textAlignVertical: 'top' }}
      />
      </Collapse>

      {task && (
        <View style={{ backgroundColor: t.card, borderRadius: 14, padding: 14, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>Time tracked</Text>
              <Text style={{ color: t.sub, fontSize: 13, marginTop: 2 }}>
                {duration(logged)} of {duration(estimateMin)} estimated
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <RoundButton icon="remove" onPress={() => store.addLogged(task.id, -15)} />
              <RoundButton icon="add" onPress={() => store.addLogged(task.id, 15)} />
            </View>
          </View>
          <Button
            title={task.done ? 'Reopen task' : 'Mark as done'}
            kind="secondary"
            icon={task.done ? 'refresh' : 'checkmark'}
            onPress={() => {
              store.setDone(task.id, !task.done);
              onClose();
            }}
          />
          <Button title="Delete task" kind="danger" icon="trash-outline" onPress={confirmDelete} />
        </View>
      )}
    </Sheet>
  );
}
