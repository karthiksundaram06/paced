import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { addDays, freeIntervals, MIN, startOfDay } from '../scheduler';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Icon, NATIVE_DRIVER, useReduceMotion } from '../ui';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DOT = 30;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function mondayOf(dayStart: number): number {
  const dow = (new Date(dayStart).getDay() + 6) % 7; // Monday = 0
  return addDays(dayStart, -dow);
}

export interface DayLoad {
  day: number;
  plannedMin: number;
  freeMin: number;
  deadlines: number;
}

/** Mon–Sun row like the Calendar app: each day shows how full it is, tap to see that day. */
export function WeekStrip({ selected, onSelect }: { selected: number; onSelect: (day: number) => void }) {
  const t = useTheme();
  const { plan, busy, settings, tasks, projects, now } = useStore();
  const today = startOfDay(now);
  const [weekOffset, setWeekOffset] = useState(0);
  const monday = addDays(mondayOf(today), weekOffset * 7);
  const lastPlannable = addDays(today, settings.horizonDays);

  const days: DayLoad[] = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(monday, i);
      const next = addDays(day, 1);
      const plannedMin = plan.blocks
        .filter((b) => b.start >= day && b.start < next)
        .reduce((m, b) => m + (b.end - b.start) / MIN, 0);
      const from = Math.max(day, now);
      const hours = next <= now ? 0 : freeIntervals(busy, settings, from, next).reduce((m, f) => m + (f.end - f.start) / MIN, 0);
      const freeMin = settings.dailyMaxMin > 0 ? Math.min(hours, settings.dailyMaxMin) : hours; // a day is full at your daily limit
      const deadlines =
        tasks.filter((x) => !x.done && plan.tasks[x.id]?.deadline !== undefined && plan.tasks[x.id].deadline! >= day && plan.tasks[x.id].deadline! < next).length +
        projects.filter((p) => p.deadline !== undefined && p.deadline >= day && p.deadline < next && (plan.projects[p.id]?.openTasks ?? 0) > 0).length;
      return { day, plannedMin, freeMin, deadlines };
    });
  }, [monday, plan, busy, settings, tasks, projects, now]);

  // One circle for the selected day that slides to the day you tap.
  const reduce = useReduceMotion();
  const selIndex = days.findIndex((d) => d.day === selected);
  const [rowWidth, setRowWidth] = useState(0);
  const [dotTop, setDotTop] = useState(0);
  const [arrived, setArrived] = useState(selIndex); // which number is on the circle (turns light when it gets there)
  const dotX = useRef(new Animated.Value(0)).current;
  const dotShown = useRef(false);
  const xFor = (i: number) => (rowWidth / 7) * i + (rowWidth / 7 - DOT) / 2;
  useEffect(() => {
    if (!rowWidth) return;
    if (selIndex < 0) {
      dotShown.current = false;
      setArrived(-1);
      return;
    }
    if (!dotShown.current || reduce) {
      dotX.setValue(xFor(selIndex));
      dotShown.current = true;
      setArrived(selIndex);
      return;
    }
    const a = Animated.timing(dotX, { toValue: xFor(selIndex), duration: 320, easing: Easing.bezier(0.3, 0.8, 0.3, 1), useNativeDriver: NATIVE_DRIVER });
    a.start();
    const h = setTimeout(() => setArrived(selIndex), 150);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selIndex, rowWidth, reduce]);

  // ‹ › slides the days sideways: the new week comes in from the side you moved to.
  const weekSlide = useRef(new Animated.Value(0)).current;
  const lastWeek = useRef(weekOffset);
  useEffect(() => {
    const dir = Math.sign(weekOffset - lastWeek.current);
    lastWeek.current = weekOffset;
    if (!dir || reduce) return;
    weekSlide.setValue(dir);
    Animated.timing(weekSlide, { toValue: 0, duration: 300, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: NATIVE_DRIVER }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekOffset]);

  const loadColor = (d: DayLoad) => {
    if (d.plannedMin <= 0) return t.border;
    const ratio = d.freeMin > 0 ? d.plannedMin / d.freeMin : 1;
    if (t.calm) return t.accent + (ratio > 0.8 ? 'FF' : ratio > 0.5 ? 'A6' : '59'); // fuller is stronger, nothing is wrong
    if (ratio > 0.8) return t.danger;
    if (ratio > 0.5) return t.warn;
    return t.ok;
  };

  const first = new Date(monday);
  const last = new Date(addDays(monday, 6));
  const range =
    first.getMonth() === last.getMonth()
      ? `${first.getDate()}–${last.getDate()} ${MONTHS[last.getMonth()]}`
      : `${first.getDate()} ${MONTHS[first.getMonth()]} – ${last.getDate()} ${MONTHS[last.getMonth()]}`;
  const weekLabel = weekOffset === 0 ? 'This week' : weekOffset === 1 ? 'Next week' : weekOffset === -1 ? 'Last week' : range;

  return (
    <View style={{ backgroundColor: t.card, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 8, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
        <Pressable hitSlop={10} onPress={() => setWeekOffset((w) => w - 1)} disabled={weekOffset <= -1} style={{ opacity: weekOffset <= -1 ? 0.25 : 1 }}>
          <Icon name="chevron-back" size={18} color={t.sub} />
        </Pressable>
        <Text style={{ flex: 1, textAlign: 'center', color: t.sub, fontSize: 13, fontWeight: '600' }}>
          {weekLabel}
          {weekOffset !== 0 && Math.abs(weekOffset) <= 1 ? ` · ${range}` : ''}
        </Text>
        <Pressable
          hitSlop={10}
          onPress={() => setWeekOffset((w) => w + 1)}
          disabled={addDays(monday, 7) > lastPlannable}
          style={{ opacity: addDays(monday, 7) > lastPlannable ? 0.25 : 1 }}
        >
          <Icon name="chevron-forward" size={18} color={t.sub} />
        </Pressable>
      </View>

      <Animated.View
        style={{
          flexDirection: 'row',
          opacity: weekSlide.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
          transform: [{ translateX: weekSlide.interpolate({ inputRange: [-1, 0, 1], outputRange: [-40, 0, 40] }) }],
        }}
        onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
      >
        {selIndex >= 0 && rowWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, top: dotTop, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: t.accent, transform: [{ translateX: dotX }] }}
          />
        )}
        {days.map((d, i) => {
          const isToday = d.day === today;
          const isSelected = d.day === selected;
          const onDot = isSelected && arrived === i;
          const past = d.day < today;
          return (
            <Pressable
              key={d.day}
              onPress={() => onSelect(d.day)}
              accessibilityLabel={`${LETTERS[i]} ${new Date(d.day).getDate()}`}
              style={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 2, opacity: past ? 0.4 : 1 }}
            >
              <Text style={{ color: t.faint, fontSize: 11, fontWeight: '600' }}>{LETTERS[i]}</Text>
              <View
                onLayout={i === 0 ? (e) => setDotTop(e.nativeEvent.layout.y) : undefined}
                style={{
                  width: DOT,
                  height: DOT,
                  borderRadius: DOT / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: isToday && !isSelected ? 1.5 : 0,
                  borderColor: t.accent,
                }}
              >
                <Text style={{ color: onDot ? t.accentText : isToday ? t.accent : t.text, fontSize: 15, fontWeight: isSelected || isToday ? '800' : '500' }}>
                  {new Date(d.day).getDate()}
                </Text>
              </View>
              <View style={{ width: 22, height: 4, borderRadius: 2, backgroundColor: loadColor(d) }} />
              <View style={{ height: 6, justifyContent: 'center' }}>
                {d.deadlines > 0 && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: t.alarm }} />}
              </View>
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
}
