import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { duration, when } from '../format';
import { cutLine, type ListedTask } from '../listAdd';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { ChipGroup, FieldLabel, Icon } from '../ui';

/** A whole list at once: paste or type it, see what Paced makes of every line, and leave out what you don't want. */
export function ListAdd({
  text,
  items,
  projectId,
  onText,
  onProject,
}: {
  text: string;
  /** What the text was read as. */
  items: ListedTask[];
  projectId?: string;
  onText: (text: string) => void;
  onProject: (id?: string) => void;
}) {
  const t = useTheme();
  const { now, projects } = useStore();
  return (
    <>
      <TextInput
        value={text}
        onChangeText={onText}
        placeholder={'One task per line\nADM report Fri 17:00 3h\nRead chapter 4 tomorrow 45m'}
        placeholderTextColor={t.faint}
        accessibilityLabel="Your list, one task per line"
        autoFocus
        multiline
        style={{ backgroundColor: t.card, color: t.text, fontSize: 16, lineHeight: 24, padding: 14, borderRadius: 14, minHeight: 140, textAlignVertical: 'top' }}
      />
      {items.length > 0 && (
        <View style={{ backgroundColor: t.card, borderRadius: 14, overflow: 'hidden' }}>
          {items.map((x, i) => (
            <View key={x.line} style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: t.border }}>
              <View style={{ flex: 1, paddingVertical: 10, gap: 2 }}>
                <Text numberOfLines={2} style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>
                  {x.title}
                </Text>
                <Text style={{ color: t.sub, fontSize: 13 }}>
                  {x.deadline === undefined ? 'No deadline' : when(x.deadline, now)} · {duration(x.estimateMin ?? 60)}
                </Text>
              </View>
              <Pressable
                onPress={() => onText(cutLine(text, x.line))}
                accessibilityRole="button"
                accessibilityLabel={`Leave out ${x.title}`}
                style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="close" size={18} color={t.faint} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
      {projects.length > 0 && (
        <View>
          <FieldLabel>Project</FieldLabel>
          <ChipGroup
            options={[{ key: '', label: 'None' }, ...projects.map((p) => ({ key: p.id, label: p.name, color: p.color }))]}
            value={projectId ?? ''}
            onChange={(k) => onProject(k || undefined)}
          />
        </View>
      )}
    </>
  );
}
