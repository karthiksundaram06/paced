import React, { useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { longDate, MONTHS_LONG, WEEKDAY_LONG, WEEKDAY_SHORT } from '../format';
import { comingDates, moveToRule, REPEATS, ruleOf, ruleText } from '../repeat';
import { addDays, startOfDay } from '../scheduler';
import { useTheme } from '../theme';
import type { Repeat, RepeatRule } from '../types';
import { ChipGroup, Collapse, FieldLabel, RoundButton, Toggle } from '../ui';

/** One of the simple repeats, or a rule of your own. */
export interface Repeats {
  repeat?: Repeat;
  rule?: RepeatRule;
}

const UNITS: { key: RepeatRule['unit']; label: string }[] = [
  { key: 'day', label: 'Days' },
  { key: 'week', label: 'Weeks' },
  { key: 'month', label: 'Months' },
  { key: 'year', label: 'Years' },
];
const MAX_EVERY = 30;

export function RepeatField({
  value,
  deadline,
  onChange,
}: {
  value: Repeats;
  deadline?: number;
  /** The new choice, and the deadline it counts from. */
  onChange: (value: Repeats, deadline?: number) => void;
}) {
  const t = useTheme();
  const from = deadline ?? addDays(startOfDay(Date.now()), 1) + 17 * 3600_000; // it repeats from a deadline
  const own = new Date(from).getDay();
  const shown = useRef<RepeatRule | undefined>(value.rule); // still there while it folds away
  if (value.rule) shown.current = value.rule;
  const rule = shown.current;

  const pick = (k: Repeat | '' | 'custom') => {
    if (!k) return onChange({}, deadline);
    if (k !== 'custom') return onChange({ repeat: k }, from);
    const start = ruleOf({ repeat: value.repeat ?? 'week' })!;
    onChange({ rule: value.rule ?? { ...start, ...(start.unit === 'week' && { days: start.days ?? [own] }) } }, from);
  };
  const change = (next: RepeatRule) => onChange({ rule: next }, moveToRule(from, next));

  return (
    <View>
      <FieldLabel>Repeat</FieldLabel>
      <ChipGroup
        options={[{ key: '', label: 'Never' }, ...REPEATS, { key: 'custom', label: 'Custom' }] as { key: Repeat | '' | 'custom'; label: string }[]}
        value={value.rule ? 'custom' : value.repeat ?? ''}
        onChange={pick}
      />
      {value.repeat && <Text style={{ color: t.sub, fontSize: 13, marginTop: 6 }}>Tick it off and the next one appears, with its new deadline.</Text>}
      <Collapse open={!!value.rule} style={{ paddingTop: 10, gap: 10 }}>
        {rule && (
          <>
            <View style={{ backgroundColor: t.card, borderRadius: 14, padding: 14, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: t.text, fontSize: 16, fontWeight: '600', flex: 1 }}>{rule.every === 1 ? `Every ${rule.unit}` : `Every ${rule.every} ${rule.unit}s`}</Text>
                <RoundButton icon="remove" label="Less time between" onPress={() => change({ ...rule, every: Math.max(1, rule.every - 1) })} />
                <RoundButton icon="add" label="More time between" onPress={() => change({ ...rule, every: Math.min(MAX_EVERY, rule.every + 1) })} />
              </View>
              <ChipGroup options={UNITS} value={rule.unit} onChange={(unit) => change({ every: 1, unit, ...(unit === 'week' && { days: [own] }) })} />
              {rule.unit === 'week' && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                    const days = rule.days ?? [own];
                    const on = days.includes(d);
                    return (
                      <Pressable
                        key={d}
                        accessibilityRole="button"
                        accessibilityLabel={WEEKDAY_LONG[d]}
                        accessibilityState={{ selected: on }}
                        onPress={() => (on ? days.length > 1 && change({ ...rule, days: days.filter((x) => x !== d) }) : change({ ...rule, days: [...days, d] }))}
                        style={{ flex: 1, maxWidth: 38, aspectRatio: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.accent : t.cardAlt }}
                      >
                        <Text style={{ color: on ? t.accentText : t.sub, fontSize: 14, fontWeight: '700' }}>{WEEKDAY_LONG[d][0]}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {rule.unit === 'day' && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontSize: 15 }}>Count from when I finish it</Text>
                    <Text style={{ color: t.sub, fontSize: 13, marginTop: 2 }}>Good for watering plants</Text>
                  </View>
                  <Toggle label="Count from when I finish it" value={!!rule.fromDone} onValueChange={(fromDone) => change({ ...rule, fromDone })} />
                </View>
              )}
            </View>
            {deadline !== undefined && (
              <View style={{ backgroundColor: t.accent + '14', borderRadius: 14, padding: 14, gap: 8 }}>
                <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>{ruleText(rule, deadline)}</Text>
                <Text style={{ color: t.sub, fontSize: 13 }}>{rule.fromDone ? 'If you finish on the day, next on' : `After ${longDate(deadline)}, next on`}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {comingDates(deadline, rule, 4).map((ms) => {
                    const d = new Date(ms);
                    const year = d.getFullYear() === new Date().getFullYear() ? '' : ` ’${String(d.getFullYear()).slice(2)}`;
                    return (
                      <View key={ms} style={{ flex: 1, alignItems: 'center', borderRadius: 12, paddingVertical: 8, backgroundColor: t.dark ? t.cardAlt : t.card }}>
                        <Text style={{ color: t.sub, fontSize: 12 }}>{WEEKDAY_SHORT[d.getDay()]}</Text>
                        <Text style={{ color: t.text, fontSize: 20, fontWeight: '700' }}>{d.getDate()}</Text>
                        <Text style={{ color: t.sub, fontSize: 12 }}>
                          {MONTHS_LONG[d.getMonth()].slice(0, 3)}
                          {year}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        )}
      </Collapse>
    </View>
  );
}
