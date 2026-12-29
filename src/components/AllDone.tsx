import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { duration } from '../format';
import { useTheme } from '../theme';
import { Button, Card, Muted } from '../ui';
import { TickCircle } from './TickCircle';

/** Everything ticked off: a tick that draws itself, and what today came to. */
export function AllDone({ tasks, workedMin, animate, onNewTask }: { tasks: number; workedMin: number; animate: boolean; onNewTask: () => void }) {
  const t = useTheme();
  const [on, setOn] = useState(!animate);
  useEffect(() => {
    const h = setTimeout(() => setOn(true), 300);
    return () => clearTimeout(h);
  }, []);
  const parts = [workedMin >= 1 ? `${duration(workedMin)} of work` : '', tasks ? `${tasks} task${tasks === 1 ? '' : 's'} finished` : ''].filter(Boolean);
  return (
    <Card style={{ alignItems: 'center', paddingTop: 34 }}>
      <TickCircle checked={on} size={56} color={t.accent} ring={t.border} />
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', marginTop: 14 }}>All done</Text>
      <Muted style={{ fontSize: 15, marginTop: 4, marginBottom: 26, textAlign: 'center' }}>Today: {parts.join(', ')}</Muted>
      <Button title="Add a task" icon="add" kind="soft" onPress={onNewTask} style={{ alignSelf: 'stretch' }} />
    </Card>
  );
}
