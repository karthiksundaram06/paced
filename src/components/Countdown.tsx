import React, { useEffect, useState } from 'react';
import { Pressable, Text, TextStyle, View } from 'react-native';
import { calmWords, countdownMode, dueWord } from '../calm';
import { useStore } from '../store';
import { CalmContext, useTheme } from '../theme';
import type { TaskPlan } from '../types';
import { blend, Icon } from '../ui';

const pad = (n: number) => String(n).padStart(2, '0');

/** "3d 04h 12m 09s", "4h 12m 09s", "12m 09s"; without seconds "3d 04h 12m", "4h 12m", "12m". */
export function countdownText(msLeft: number, seconds = true): string {
  const total = Math.floor(Math.abs(msLeft) / 1000);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const sec = seconds ? ` ${pad(s)}s` : '';
  if (d > 0) return `${d}d ${pad(h)}h ${pad(m)}m${sec}`;
  if (h > 0) return `${h}h ${pad(m)}m${sec}`;
  return seconds ? `${m}m ${pad(s)}s` : `${m}m`;
}

/** For lists, where a row of ticking seconds is noise: the two biggest parts, "4d 11h", "5h 54m", "12m". */
export function shortCountdown(msLeft: number): string {
  const min = Math.floor(Math.abs(msLeft) / 60_000);
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  if (d > 0) return `${d}d ${pad(h)}h`;
  return h > 0 ? `${h}h ${pad(min % 60)}m` : `${min}m`;
}

/** Whether timers show seconds (Settings → Appearance). */
function useShowSeconds(): boolean {
  return useStore().settings.showSeconds !== false;
}

/** Colour by urgency: red under a day (or overdue), orange under three days. Never when calm. */
export function useCountdownColor(msLeft: number): string {
  const t = useTheme();
  if (t.calm) return msLeft > 0 ? t.accent : t.sub;
  if (msLeft <= 24 * 3600_000) return t.danger;
  if (msLeft <= 72 * 3600_000) return t.warn;
  return t.accent;
}

/** Ticks on its own (every second unless told otherwise), so the rest of the screen doesn't re-render. */
function useTick(ms = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(h);
  }, [ms]);
  return now;
}

/** Small pill: "⏳ 1d 04h left" */
export function CountdownPill({ to }: { to: number }) {
  const { calm } = useTheme();
  const now = useTick(10_000);
  const left = to - now;
  const color = useCountdownColor(left);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        alignSelf: 'flex-start',
        backgroundColor: color + '1F',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        ...blend(),
      }}
    >
      <Icon name={left > 0 || calm ? 'hourglass-outline' : 'alert-circle'} size={13} color={color} style={blend() as TextStyle} />
      <Text style={[{ color, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }, blend() as TextStyle]}>
        {calm ? dueWord(to, now) : left > 0 ? `${shortCountdown(left)} left` : `Overdue ${shortCountdown(left)}`}
      </Text>
    </View>
  );
}

/** Just the ticking text, for places with their own styling (e.g. the running-timer card). */
export function CountdownText({ to, style }: { to: number; style?: TextStyle }) {
  const { calm } = useTheme();
  const now = useTick();
  const sec = useShowSeconds();
  const left = to - now;
  if (calm) return null; // you're working on it, and the line above says when it's due
  return <Text style={[{ fontVariant: ['tabular-nums'] }, style]}>{left > 0 ? `${countdownText(left, sec)} left` : `overdue ${countdownText(left, sec)}`}</Text>;
}

/** Large ticking number for cards; `short` for lists. */
export function CountdownBig({ to, style, label = true, short }: { to: number; style?: TextStyle; label?: boolean | string; short?: boolean }) {
  const t = useTheme();
  const now = useTick(short ? 10_000 : 1000);
  const sec = useShowSeconds();
  const left = to - now;
  const color = useCountdownColor(left);
  return (
    <View>
      {label && (
        <Text style={{ color: t.sub, fontSize: 13, fontWeight: '600' }}>{left <= 0 ? 'Overdue by' : typeof label === 'string' ? label : 'Time left'}</Text>
      )}
      <Text style={[{ color: short && t.calm ? t.sub : color, fontSize: 22, fontWeight: '600', fontVariant: ['tabular-nums'] }, blend() as TextStyle, style]}>
        {!short ? countdownText(left, sec) : t.calm ? dueWord(to, now) : shortCountdown(left)}
      </Text>
    </View>
  );
}

/** Tells every screen when the countdown is in words (Settings → Appearance → Countdown). */
export function CalmProvider({ children }: { children: React.ReactNode }) {
  return <CalmContext.Provider value={countdownMode(useStore().settings) === 'words'}>{children}</CalmContext.Provider>;
}

/** The main card's countdown, in numbers or in words. */
export function MainCountdown(props: { tp: TaskPlan; to: number; label: string }) {
  return useTheme().calm ? <InWords {...props} /> : <CountdownBig to={props.to} label={props.label} />;
}

/** Tap it and the numbers show for a moment. */
function InWords({ tp, to, label }: { tp: TaskPlan; to: number; label: string }) {
  const t = useTheme();
  const { now } = useStore();
  const [numbers, setNumbers] = useState(false);
  useEffect(() => {
    if (!numbers) return;
    const h = setTimeout(() => setNumbers(false), 4000);
    return () => clearTimeout(h);
  }, [numbers]);
  const [say, help] = calmWords(tp, now);
  return (
    <Pressable onPress={() => setNumbers((v) => !v)} accessibilityRole="button" accessibilityHint="Shows the time left" style={{ minHeight: 66, gap: 2 }}>
      <Text style={{ color: t.sub, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      {numbers ? (
        <CountdownBig to={to} label={false} />
      ) : (
        <>
          <Text style={{ color: t.accent, fontSize: 22, fontWeight: '600' }}>{say}</Text>
          {!!help && <Text style={{ color: t.sub, fontSize: 14 }}>{help}</Text>}
        </>
      )}
    </Pressable>
  );
}
