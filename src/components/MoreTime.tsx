import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { duration } from '../format';
import { useTheme } from '../theme';
import { pressStyle, useReduceMotion } from '../ui';

/** A row of small answers under a question ("How much longer?"). On the accent-coloured card, pass its text colour. */
export function Answers({ options, onCard }: { options: { label: string; onPress: () => void; strong?: boolean }[]; onCard?: string }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const ink = onCard ?? t.accent;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Pressable
          key={o.label}
          accessibilityRole="button"
          onPress={o.onPress}
          style={({ pressed }) => [
            { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: o.strong ? ink : ink + (onCard ? '2E' : '1F') },
            pressStyle(pressed, reduce),
          ]}
        >
          <Text style={{ color: o.strong ? (onCard ? t.accent : t.accentText) : ink, fontWeight: '700', fontSize: 14 }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const MORE = [30, 60, 120];

/** "How much longer?" once a task has used up its estimate. */
export function MoreTime({ onMore, onDone, onCard }: { onMore: (min: number) => void; onDone?: () => void; onCard?: string }) {
  return (
    <Answers
      onCard={onCard}
      options={[
        ...MORE.map((m) => ({ label: duration(m), onPress: () => onMore(m) })),
        ...(onDone ? [{ label: "It's done", onPress: onDone, strong: true }] : []),
      ]}
    />
  );
}
