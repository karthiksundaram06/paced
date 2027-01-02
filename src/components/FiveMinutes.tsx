import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { doneWords, fiveStage, minutesLeft, TINY_STEPS } from '../fiveMinutes';
import { duration } from '../format';
import { nextStep, stepsDone } from '../repeat';
import { MIN } from '../scheduler';
import { useStore } from '../store';
import { useTheme } from '../theme';
import type { Task } from '../types';
import { Button, Card, Muted } from '../ui';
import { Answers } from './MoreTime';
import { NextStep } from './Steps';
import { TickCircle } from './TickCircle';
import { TimeDisc } from './TimeDisc';

/** Keeps the screen on while `on`, where the browser can (iPhone: from iOS 16.4). */
function useAwake(on: boolean) {
  useEffect(() => {
    const api = Platform.OS === 'web' ? (navigator as Navigator & { wakeLock?: WakeLock }).wakeLock : undefined;
    if (!on || !api) return;
    let lock: WakeLockSentinel | undefined;
    let over = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await api.request('screen');
        if (over) lock.release();
      } catch {
        // Low Power Mode, or not allowed: the screen just dims as usual
      }
    };
    ask();
    document.addEventListener('visibilitychange', ask); // the browser lets go of it whenever the page is hidden
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', ask);
      lock?.release().catch(() => {});
    };
  }, [on]);
}

/** The timer card for "Just 5 minutes": a circle that empties, then "That counts". */
export function FiveCard({
  task,
  stopped,
  onStop,
  onKeepGoing,
  onEnough,
}: {
  task: Task;
  /** The timer has been stopped: the minutes it ran. */
  stopped?: number;
  onStop: (min: number) => void;
  onKeepGoing: () => void;
  onEnough: () => void;
}) {
  const t = useTheme();
  const { timer, now, stopTimer, fixTimer, tickStep, setDone } = useStore();
  const stage = stopped === undefined ? fiveStage(timer, now) : 'reached';
  useAwake(stage === 'going');
  const [ticked, setTicked] = useState(false);
  useEffect(() => {
    if (stage !== 'reached') return setTicked(false);
    const h = setTimeout(() => setTicked(true), 250);
    return () => clearTimeout(h);
  }, [stage]);
  const min = stopped ?? Math.floor((now - (timer?.startedAt ?? now)) / MIN);
  const step = nextStep(task);
  const ink = t.accentText;

  if (stage === 'going' && timer)
    return (
      <Card style={{ backgroundColor: t.accent, gap: 8 }}>
        <Text style={{ color: ink, opacity: 0.8, fontWeight: '700', fontSize: 13 }}>JUST 5 MINUTES</Text>
        <Text style={{ color: ink, fontSize: 20, fontWeight: '800' }} numberOfLines={2}>
          {task.title}
        </Text>
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 10 }}>
          <TimeDisc timer={timer} size={148} color={ink} />
          <Text style={{ color: ink, fontSize: 24, fontWeight: '700' }}>{minutesLeft(timer, now)} min</Text>
        </View>
        {step ? (
          <NextStep step={step} count={stepsDone(task)!} onTick={() => tickStep(task.id, step.id)} color={ink} sub={ink} />
        ) : (
          <Text style={{ color: ink, opacity: 0.9, textAlign: 'center', fontSize: 15 }}>Just begin. Anywhere is fine.</Text>
        )}
        <Button
          title="Stop here"
          kind="secondary"
          onPress={() => {
            stopTimer();
            onStop(min);
          }}
          style={{ marginTop: 4 }}
        />
      </Card>
    );

  if (stage === 'ask') {
    const answer = (m: number) => () => {
      fixTimer(m);
      onStop(m);
    };
    return (
      <Card style={{ gap: 10 }}>
        <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }} numberOfLines={2}>
          {task.title}
        </Text>
        <Muted>The timer ran on for {duration(min)}. How much of that was work?</Muted>
        <Answers
          options={[
            { label: '5m', onPress: answer(5) },
            { label: `All ${duration(min)}`, onPress: answer(min) },
          ]}
        />
      </Card>
    );
  }

  return (
    <Card style={{ alignItems: 'center', paddingTop: 28, gap: 10 }}>
      <TickCircle checked={ticked} size={52} color={t.accent} ring={t.border} />
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', marginTop: 4 }}>That counts</Text>
      <Muted style={{ fontSize: 15, textAlign: 'center', marginBottom: 12 }}>{doneWords(min, task.title)}</Muted>
      <Button title="Keep going" icon="play" kind="soft" onPress={onKeepGoing} style={{ alignSelf: 'stretch' }} />
      <View style={{ flexDirection: 'row', alignSelf: 'stretch' }}>
        <Button title="Enough for now" kind="plain" onPress={onEnough} style={{ flex: 3, paddingVertical: 8, paddingHorizontal: 4 }} />
        <Button title="It's done" kind="plain" onPress={() => setDone(task.id, true)} style={{ flex: 2, paddingVertical: 8, paddingHorizontal: 4 }} />
      </View>
    </Card>
  );
}

/** "Not now" on a stuck task: maybe it's just too big to start. */
export function TinyStep({ onPick }: { onPick: (title: string) => void }) {
  const t = useTheme();
  const [own, setOwn] = useState('');
  const add = () => own.trim() && onPick(own.trim());
  return (
    <View style={{ gap: 10, padding: 12, borderRadius: 12, backgroundColor: t.cardAlt }}>
      <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>Too big to start? Pick a tiny first step.</Text>
      <Answers options={TINY_STEPS.map((label) => ({ label, onPress: () => onPick(label) }))} />
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          value={own}
          onChangeText={setOwn}
          onSubmitEditing={add}
          placeholder="Or type your own"
          placeholderTextColor={t.faint}
          accessibilityLabel="Your own first step"
          returnKeyType="done"
          style={{ backgroundColor: t.card, color: t.text, fontSize: 16, paddingVertical: 10, paddingLeft: 12, paddingRight: 60, borderRadius: 10 }}
        />
        {!!own.trim() && (
          <Pressable hitSlop={10} onPress={add} accessibilityRole="button" style={{ position: 'absolute', right: 12 }}>
            <Text style={{ color: t.accent, fontSize: 15, fontWeight: '700' }}>Add</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
