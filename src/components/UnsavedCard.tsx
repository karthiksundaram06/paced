import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { deviceIsSafari, isHomeScreenApp, readQuiet, shouldWarnUnsaved, writeQuiet } from '../platform';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Button, Card, Icon, Muted } from '../ui';
import { saveBackup } from '../webFiles';

/** Safari, no backup: your tasks could be cleared. Offers a copy or the iCloud backup, then stays quiet for two weeks. */
export function UnsavedCard({ onOpenGuide, otherwise = null }: { onOpenGuide: () => void; /** Shown when there's nothing to warn about. */ otherwise?: React.ReactNode }) {
  const t = useTheme();
  const s = useStore();
  const [quietSince, setQuiet] = useState(readQuiet);
  const [note, setNote] = useState<string | null>(null);
  const hush = () => {
    writeQuiet(Date.now());
    setQuiet(Date.now());
  };
  const show = shouldWarnUnsaved({
    tasks: s.tasks.length,
    backedUp: !!(s.sync.backupAt || s.sync.backupSetup),
    safari: deviceIsSafari(),
    homeScreenApp: isHomeScreenApp(),
    quietSince,
    now: s.now,
  });
  if (!show) return <>{otherwise}</>;
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="shield-checkmark-outline" size={20} color={t.accent} />
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', flex: 1 }}>Keep your tasks safe</Text>
        <Pressable hitSlop={12} onPress={hush} accessibilityLabel="Close">
          <Icon name="close" size={20} color={t.faint} />
        </Pressable>
      </View>
      <Muted style={{ fontSize: 13 }}>
        They're only in Safari on this device, and Safari can clear them if you don't open Paced for a week. A copy or the iCloud backup keeps them.
      </Muted>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          title="Save a copy"
          onPress={async () => {
            const text = await saveBackup(s.exportData());
            if (/cancel/i.test(text)) setNote(text);
            else hush();
          }}
          style={{ flex: 1 }}
        />
        <Button title="iCloud backup" kind="secondary" onPress={onOpenGuide} style={{ flex: 1 }} />
      </View>
      {note && <Muted style={{ fontSize: 13 }}>{note}</Muted>}
    </Card>
  );
}
