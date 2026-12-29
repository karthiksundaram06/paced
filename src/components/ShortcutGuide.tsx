import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { GUIDE, QUICK_AFTER, QUICK_BEFORE, SHORTCUT_LINK } from '../guideSteps';
import { SHORTCUT_NAME, shortcutOutdated } from '../shortcutBridge';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Button, Card, Collapse, Muted, Sheet } from '../ui';

export function ShortcutGuide({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const [byHand, setByHand] = useState(false);
  const quick = !!SHORTCUT_LINK;
  const outdated = shortcutOutdated(useStore().sync.shortcutVersion);
  return (
    <Sheet visible={visible} title="Connect your calendar" onClose={onClose} onSave={onClose} saveLabel="Done">
      <Card style={{ gap: 6, backgroundColor: t.accent + '14' }}>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>Why a Shortcut?</Text>
        <Muted style={{ lineHeight: 20 }}>
          Websites can't read your iPhone Calendar, but Apple's Shortcuts app can. {quick ? 'You add one shortcut' : 'You build one shortcut'}, "{SHORTCUT_NAME}", once
          {quick ? '' : ' (about 10 minutes)'}. It writes your deadlines into a "Paced" calendar, reads your events and opens
          Paced with them. Make it your Paced icon and every open syncs by itself.
        </Muted>
      </Card>
      {outdated && (
        <Card>
          <Text style={{ color: t.text, lineHeight: 21, fontSize: 15 }}>
            Your {SHORTCUT_NAME} is an old version. Delete it in Shortcuts first, then do these steps. Your tasks and your "Paced" calendar stay as they are.
          </Text>
        </Card>
      )}
      {quick && (
        <View style={{ gap: 8 }}>
          <StepRow n={1} text={QUICK_BEFORE} />
          <StepRow n={2} text="Add the finished shortcut:">
            <Button title="Get the shortcut" icon="download-outline" onPress={() => Linking.openURL(SHORTCUT_LINK)} />
          </StepRow>
          {QUICK_AFTER.map((x, i) => (
            <StepRow key={x} n={i + 3} text={x} />
          ))}
          <Button title={byHand ? 'Hide the manual steps' : 'Build it by hand instead'} kind="plain" onPress={() => setByHand((v) => !v)} />
        </View>
      )}
      <Collapse open={!quick || byHand} style={{ gap: 16 }}>
        <Manual />
      </Collapse>
    </Sheet>
  );
}

function StepRow({ n, text, children }: { n: number; text: string; children?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, backgroundColor: t.card, borderRadius: 12, padding: 12 }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.accentText, fontWeight: '800', fontSize: 12 }}>{n}</Text>
      </View>
      <View style={{ flex: 1, gap: 10 }}>
        <Text style={{ color: t.text, lineHeight: 21, fontSize: 15 }}>{text}</Text>
        {children}
      </View>
    </View>
  );
}

/** Every action of the shortcut, step by step. */
function Manual() {
  const t = useTheme();
  let n = 0;
  return (
    <>
      {GUIDE.map((section) => (
        <View key={section.title} style={{ gap: 8 }}>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '800', marginTop: 6 }}>{section.title}</Text>
          {section.note && <Muted style={{ fontSize: 13 }}>{section.note}</Muted>}
          {section.steps.map((step) => (
            <StepRow key={step} n={++n} text={step} />
          ))}
        </View>
      ))}
    </>
  );
}
