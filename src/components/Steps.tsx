import React, { useRef, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View, type TextStyle } from 'react-native';
import { useTheme } from '../theme';
import type { Step } from '../types';
import { Icon } from '../ui';
import { TickCircle } from './TickCircle';

export const newStep = (title: string): Step => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title, done: false });

// The row itself is the field; a browser's own focus box around half of it only looks broken.
const PLAIN = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

/** The steps of a task in the editor: tick, rename, remove, add. Return adds the next one. */
export function StepsField({ steps, onChange }: { steps: Step[]; onChange: (s: Step[]) => void }) {
  const t = useTheme();
  const [text, setText] = useState('');
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const add = () => {
    const title = text.trim();
    if (!title) return;
    onChange([...steps, newStep(title)]);
    setText('');
    input.current?.focus();
  };
  const patch = (id: string, p: Partial<Step>) => onChange(steps.map((s) => (s.id === id ? { ...s, ...p } : s)));
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 14, overflow: 'hidden' }}>
      {steps.map((s) => (
        <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderBottomWidth: 0.5, borderBottomColor: t.border }}>
          <Pressable hitSlop={10} accessibilityLabel={`${s.done ? 'Mark not done' : 'Mark done'}: ${s.title}`} onPress={() => patch(s.id, { done: !s.done })}>
            <TickCircle checked={s.done} size={22} color={t.ok} ring={t.faint} />
          </Pressable>
          <TextInput
            value={s.title}
            onChangeText={(v) => patch(s.id, { title: v })}
            onBlur={() => !s.title.trim() && onChange(steps.filter((x) => x.id !== s.id))}
            style={[{ flex: 1, minWidth: 0, color: s.done ? t.faint : t.text, textDecorationLine: s.done ? 'line-through' : 'none', fontSize: 16, paddingVertical: 12 }, PLAIN]}
          />
          <Pressable hitSlop={10} accessibilityLabel={`Remove ${s.title}`} onPress={() => onChange(steps.filter((x) => x.id !== s.id))}>
            <Icon name="close" size={18} color={t.faint} />
          </Pressable>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
        <Icon name="add" size={22} color={t.accent} />
        <TextInput
          ref={input}
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          onBlur={add}
          blurOnSubmit={false}
          returnKeyType="next"
          placeholder={steps.length ? 'Add another step' : 'Add a step'}
          placeholderTextColor={t.faint}
          style={[{ flex: 1, minWidth: 0, color: t.text, fontSize: 16, paddingVertical: 12 }, PLAIN]}
        />
      </View>
    </View>
  );
}

/** "Next step: Outline", ticked off in place. */
export function NextStep({ step, count, onTick, color, sub }: { step: Step; count: [number, number]; onTick: () => void; color?: string; sub?: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={onTick} accessibilityRole="button" accessibilityLabel={`Mark step done: ${step.title}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 2 }}>
      <TickCircle key={step.id} checked={false} size={22} color={color ?? t.ok} ring={color ?? t.faint} />
      <Text style={{ color: color ?? t.text, fontSize: 15, fontWeight: '600', flex: 1 }} numberOfLines={1}>
        {step.title}
      </Text>
      <Text style={{ color: sub ?? t.sub, fontSize: 13 }}>
        step {count[0] + 1} of {count[1]}
      </Text>
    </Pressable>
  );
}
