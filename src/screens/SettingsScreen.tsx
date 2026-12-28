import React, { useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import * as CalendarApi from '../calendar';
import { CalendarSyncCard } from '../components/CalendarSyncCard';
import { WidgetCard } from '../components/WidgetCard';
import { DateTimeInput } from '../components/DateTimeInput';
import { Screen } from '../components/Screen';
import { confirmAction, notify } from '../confirm';
import { withFade } from '../fade';
import { SHORTCUT_NAME } from '../shortcutBridge';
import { deviceHasShortcuts } from '../platform';
import { pickBackupFile, saveBackup } from '../webFiles';
import { WEEKDAY_SHORT, duration, relative } from '../format';
import { startOfDay } from '../scheduler';
import { IS_WEB, useStore } from '../store';
import { ACCENTS, useTheme } from '../theme';
import { Button, Card, Chip, ChipGroup, Divider, Icon, Muted, SectionTitle, Sheet } from '../ui';
import { CURRENT_VERSION, releaseDate, RELEASES } from '../changelog';

const FONTS: { key: 'system' | 'inter' | 'serif' | 'mono'; name: string; note: string; preview: string }[] = [
  { key: 'system', name: 'Default', note: 'iPhone system font', preview: '-apple-system, system-ui, sans-serif' },
  { key: 'inter', name: 'Notion', note: 'Inter, Notion’s sans', preview: "'InterVariable', sans-serif" },
  { key: 'serif', name: 'Serif', note: 'Like Notion’s Serif', preview: "'New York', ui-serif, Georgia, serif" },
  { key: 'mono', name: 'Mono', note: 'Like Notion’s Mono', preview: "ui-monospace, 'SF Mono', Menlo, monospace" },
];

const MOTION: { key: 'follow' | 'always' | 'off'; label: string }[] = [
  { key: 'follow', label: 'Follow device' },
  { key: 'always', label: 'Always on' },
  { key: 'off', label: 'Off' },
];
const THEMES: { key: 'system' | 'light' | 'dark'; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];
const EARLY_REMINDERS = [0, 30, 60, 120, 1440];
const earlyLabel = (v: number) => (v === 0 ? 'Off' : v === 1440 ? '1 day' : v >= 60 ? `${v / 60} h` : `${v} min`);

export function SettingsScreen({ onOpenGuide }: { onOpenGuide: () => void }) {
  const t = useTheme();
  const s = useStore();
  const { settings, permission, updateSettings } = s;
  const [calendars, setCalendars] = useState<CalendarApi.CalendarInfo[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);

  useEffect(() => {
    if (IS_WEB || permission !== 'granted') return;
    CalendarApi.listCalendars(settings.appCalendarId).then(setCalendars).catch(() => setCalendars([]));
  }, [permission, settings.appCalendarId]);

  const others = calendars.filter((c) => !c.isApp);
  const isBusyCal = (id: string) => (settings.busyCalendarIds ? settings.busyCalendarIds.includes(id) : true);
  const toggleCal = (id: string, on: boolean) => {
    const current = settings.busyCalendarIds ?? others.map((c) => c.id);
    const next = on ? [...new Set([...current, id])] : current.filter((x) => x !== id);
    updateSettings({ busyCalendarIds: next });
  };

  const day = startOfDay(Date.now());
  const timeValue = (min: number) => day + min * 60_000;
  const fromDate = (ms: number) => {
    const d = new Date(ms);
    return d.getHours() * 60 + d.getMinutes();
  };

  const row = (label: string, sub: string | undefined, right: React.ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 16 }}>{label}</Text>
        {sub && <Muted style={{ fontSize: 12, marginTop: 2 }}>{sub}</Muted>}
      </View>
      {right}
    </View>
  );

  const chips = (values: number[], current: number, onPick: (v: number) => void, fmt: (v: number) => string) => (
    <ChipGroup options={values.map((v) => ({ key: v, label: fmt(v) }))} value={current} onChange={onPick} style={{ marginTop: 8 }} />
  );

  return (
    <Screen title="Settings">
      <SectionTitle>Appearance</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Text style={{ color: t.text, fontSize: 16 }}>Colour</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, justifyContent: 'space-between' }}>
          {ACCENTS.map((a) => {
            const selected = (settings.accent ?? 'indigo') === a.key;
            const swatch = t.dark ? a.dark : a.light;
            return (
              <Pressable
                key={a.key}
                onPress={() => withFade(() => updateSettings({ accent: a.key }))}
                style={{ width: '25%', alignItems: 'center', gap: 6 }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: swatch,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 3,
                    borderColor: selected ? t.text : 'transparent',
                  }}
                >
                  {selected && <Icon name="checkmark" size={22} color={t.dark ? '#0B0B12' : '#FFFFFF'} />}
                </View>
                <Text style={{ color: selected ? t.text : t.sub, fontSize: 12, fontWeight: selected ? '700' : '500' }}>{a.name}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={{ color: t.text, fontSize: 16 }}>Font</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {FONTS.map((f) => {
            const selected = (settings.font ?? 'system') === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => withFade(() => updateSettings({ font: f.key }))}
                style={{
                  width: '47%',
                  flexGrow: 1,
                  borderRadius: 12,
                  padding: 12,
                  gap: 2,
                  borderWidth: 2,
                  borderColor: selected ? t.accent : t.border,
                  backgroundColor: selected ? t.accent + '14' : t.cardAlt,
                }}
              >
                {/* Inline font so each tile previews its own font whatever is selected */}
                <Text style={{ color: t.text, fontSize: 24, fontFamily: f.preview }}>Aa</Text>
                <Text style={{ color: selected ? t.accent : t.text, fontSize: 14, fontWeight: '700' }}>{f.name}</Text>
                <Text style={{ color: t.sub, fontSize: 12 }}>{f.note}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        {row(
          'Show seconds',
          'Countdowns and timers tick every second. Off: they show minutes only (2d 04h 12m).',
          <Switch value={settings.showSeconds !== false} onValueChange={(v) => updateSettings({ showSeconds: v })} trackColor={{ true: t.accent }} />
        )}
        <Divider />
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Theme</Text>
          <Muted style={{ fontSize: 13, marginTop: 2 }}>System follows your device's light or dark setting. Chosen for this device only.</Muted>
          <ChipGroup
            options={THEMES}
            value={settings.appearance ?? 'system'}
            onChange={(k) => withFade(() => updateSettings({ appearance: k }))}
            style={{ marginTop: 8 }}
          />
        </View>
        <Divider />
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Animations</Text>
          <Muted style={{ fontSize: 13, marginTop: 2 }}>
            Follow device: still when Reduce Motion is on (Settings → Accessibility → Motion). Always on: Paced animates anyway. Off: nothing moves.
          </Muted>
          <ChipGroup options={MOTION} value={settings.motion ?? 'follow'} onChange={(k) => updateSettings({ motion: k })} style={{ marginTop: 8 }} />
        </View>
      </Card>

      <SectionTitle>Calendar</SectionTitle>
      {IS_WEB && !deviceHasShortcuts() ? (
        <Card>
          <Muted style={{ lineHeight: 20 }}>
            Calendar and iCloud sync run through Apple's Shortcuts app, so they work on iPhone, iPad and Mac. Tasks on this device stay in this
            browser; use Back up tasks below to keep a copy or move them.
          </Muted>
        </Card>
      ) : IS_WEB ? (
        <>
          <CalendarSyncCard onOpenGuide={onOpenGuide} />
          <Card style={{ gap: 12 }}>
            {row(
              'Work blocks in Calendar',
              'Off: Calendar shows each deadline on its day, nothing else. On: it also shows the study and work blocks Paced plans before each deadline (Today always shows them).',
              <Switch value={settings.calendarBlocks} onValueChange={(v) => updateSettings({ calendarBlocks: v })} trackColor={{ true: t.accent }} />
            )}
            <Divider />
            <View>
              <Text style={{ color: t.text, fontSize: 16 }}>Early reminder</Text>
              <Muted style={{ fontSize: 13, marginTop: 2 }}>
                Calendar also alerts you this long before each deadline, besides the alert at the deadline itself.
              </Muted>
              {chips(EARLY_REMINDERS, settings.earlyReminderMin ?? 60, (v) => updateSettings({ earlyReminderMin: v }), earlyLabel)}
            </View>
            <Divider />
            {s.sync.backupSetup || s.sync.backupAt
              ? row(
                  'Sync automatically',
                  'On: about 20 seconds after you stop changing tasks, Paced saves them to iCloud Drive and your Calendar by itself (Shortcuts flashes for a moment), and your other Apple devices pick them up when you open Paced there. Off: pull Today down when you want to save.',
                  <Switch value={settings.autoSync !== false} onValueChange={(v) => updateSettings({ autoSync: v, autoWrite: false })} trackColor={{ true: t.accent }} />
                )
              : row(
                  'Update Calendar automatically',
                  'On: a few seconds after you add, finish or delete a task, Paced updates your Calendar (Shortcuts opens for a moment). It never does this just because you opened Paced. Off: tap Sync now when you want it. Either way, your events refresh in the background whenever you open Paced from its icon.',
                  <Switch value={settings.autoWrite} onValueChange={(v) => updateSettings({ autoWrite: v })} trackColor={{ true: t.accent }} />
                )}
          </Card>
          <Muted style={{ fontSize: 12, paddingHorizontal: 4 }}>
            Which calendars count as busy is set inside the "{SHORTCUT_NAME}" shortcut (Find Calendar Events filters). For the alerts,
            set its Add New Event alert to "At time of event" once; when they come is set here.
          </Muted>
          <SectionTitle>Lock Screen countdown</SectionTitle>
          <WidgetCard />
        </>
      ) : (
      <Card style={{ gap: 12 }}>
        {permission !== 'granted' ? (
          <>
            <Muted>Paced needs calendar access to plan around your events and to write work blocks and deadlines.</Muted>
            <Button title="Allow calendar access" icon="lock-open-outline" onPress={s.connectCalendar} />
          </>
        ) : (
          <>
            {row(
              'Write to calendar',
              'Adds your deadlines to a separate "Paced" calendar, with alerts',
              <Switch value={settings.writeToCalendar} onValueChange={(v) => updateSettings({ writeToCalendar: v })} trackColor={{ true: t.accent }} />
            )}
            {settings.writeToCalendar && (
              <>
                {!!s.sync.lastError && <Text style={{ color: t.danger, fontSize: 13 }}>{s.sync.lastError}</Text>}
                <Button title={s.syncing ? 'Updating…' : 'Update calendar now'} kind="secondary" icon="sync" disabled={s.syncing} onPress={s.syncNow} />
              </>
            )}
            {settings.writeToCalendar &&
              row(
                'Work blocks too',
                'Also add the work blocks Paced plans before each deadline',
                <Switch value={settings.calendarBlocks} onValueChange={(v) => updateSettings({ calendarBlocks: v })} trackColor={{ true: t.accent }} />
              )}
            {settings.writeToCalendar && settings.calendarBlocks && (
              <View>
                <Text style={{ color: t.text, fontSize: 16 }}>Alert before each work block</Text>
                {chips([0, 5, 10, 15], settings.alertMin, (v) => updateSettings({ alertMin: v }), (v) => (v ? `${v} min` : 'None'))}
              </View>
            )}
            <Divider />
            {row(
              'Ignore all-day events',
              'Birthdays and holidays won’t block your time',
              <Switch value={settings.ignoreAllDay} onValueChange={(v) => updateSettings({ ignoreAllDay: v })} trackColor={{ true: t.accent }} />
            )}
            <Divider />
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>Calendars that make you busy</Text>
            {others.length === 0 && <Muted>No calendars found.</Muted>}
            {others.map((c) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.color }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text }}>{c.title}</Text>
                  {!!c.sourceName && <Muted style={{ fontSize: 12 }}>{c.sourceName}</Muted>}
                </View>
                <Switch value={isBusyCal(c.id)} onValueChange={(v) => toggleCal(c.id, v)} trackColor={{ true: t.accent }} />
              </View>
            ))}
          </>
        )}
      </Card>
      )}

      <SectionTitle>When you work</SectionTitle>
      <Card style={{ gap: 12 }}>
        {row(
          'Start of day',
          undefined,
          <DateTimeInput value={timeValue(settings.dayStartMin)} mode="time" onChange={(ms) => updateSettings({ dayStartMin: fromDate(ms) })} />
        )}
        {row(
          'End of day',
          undefined,
          <DateTimeInput value={timeValue(settings.dayEndMin)} mode="time" onChange={(ms) => updateSettings({ dayEndMin: fromDate(ms) })} />
        )}
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Most work in a day</Text>
          <Muted style={{ fontSize: 13, marginTop: 2 }}>Paced plans up to this, and tells you when a deadline needs more.</Muted>
          {chips([180, 240, 300, 360, 480, 0], settings.dailyMaxMin, (v) => updateSettings({ dailyMaxMin: v }), (v) => (v ? duration(v) : 'No limit'))}
        </View>
        {row(
          'Lunch break',
          'Keeps 12:30–13:15 free',
          <Switch value={settings.lunchBreak} onValueChange={(v) => updateSettings({ lunchBreak: v })} trackColor={{ true: t.accent }} />
        )}
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Work days</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const on = settings.workDays.includes(d);
              return (
                <Chip
                  key={d}
                  label={WEEKDAY_SHORT[d]}
                  selected={on}
                  onPress={() => {
                    const next = on ? settings.workDays.filter((x) => x !== d) : [...settings.workDays, d];
                    if (next.length) updateSettings({ workDays: next });
                  }}
                />
              );
            })}
          </View>
        </View>
      </Card>

      <SectionTitle>Work blocks</SectionTitle>
      <Card style={{ gap: 14 }}>
        {row(
          'Spread work out',
          'On: each task is split evenly over the days before its deadline (3 h of exam prep due in 6 days becomes 30 min a day). Off: Paced plans it as early as possible.',
          <Switch value={settings.spreadWork} onValueChange={(v) => updateSettings({ spreadWork: v })} trackColor={{ true: t.accent }} />
        )}
        <Divider />
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Longest block</Text>
          <Muted style={{ fontSize: 12 }}>Bigger tasks get split into blocks of at most this</Muted>
          {chips([45, 60, 90, 120, 180], settings.maxChunkMin, (v) => updateSettings({ maxChunkMin: v, minChunkMin: Math.min(settings.minChunkMin, v) }), duration)}
        </View>
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Shortest block</Text>
          <Muted style={{ fontSize: 12 }}>Gaps smaller than this are left free</Muted>
          {chips([15, 25, 30, 45], settings.minChunkMin, (v) => updateSettings({ minChunkMin: v, maxChunkMin: Math.max(settings.maxChunkMin, v) }), duration)}
        </View>
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Break after each block</Text>
          {chips([0, 5, 10, 15], settings.breakMin, (v) => updateSettings({ breakMin: v }), (v) => (v ? `${v} min` : 'None'))}
        </View>
      </Card>

      <SectionTitle>Deadlines</SectionTitle>
      <Card style={{ gap: 14 }}>
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Safety margin on suggested deadlines</Text>
          <Muted style={{ fontSize: 12 }}>Added on top of the projected finish time, because things take longer than planned</Muted>
          {chips([10, 20, 30, 50], settings.bufferPct, (v) => updateSettings({ bufferPct: v }), (v) => `${v}%`)}
        </View>
        <View>
          <Text style={{ color: t.text, fontSize: 16 }}>Plan ahead</Text>
          {chips([14, 28, 42, 60], settings.horizonDays, (v) => updateSettings({ horizonDays: v }), (v) => `${v} days`)}
        </View>
      </Card>

      <SectionTitle>Data</SectionTitle>
      <Card style={{ gap: 10 }}>
        {IS_WEB && (
          <>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name={s.sync.backupAt ? 'cloud-done-outline' : 'cloud-offline-outline'} size={22} color={s.sync.backupAt ? t.ok : t.sub} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 16 }}>{s.sync.backupAt ? 'Backed up to iCloud Drive' : deviceHasShortcuts() ? 'iCloud Drive backup is off' : 'Only in this browser'}</Text>
                <Muted style={{ fontSize: 12 }}>
                  {s.sync.backupAt
                    ? `Last saved ${relative(s.sync.backupAt, s.now)}. Saved each time you sync, and loaded on your other devices when you open Paced from its icon. Clearing Safari doesn't touch it.`
                    : deviceHasShortcuts()
                      ? "Clearing Safari history, or not opening Paced for a week, can erase your tasks unless they are backed up. Add the backup steps to your Paced Sync shortcut (Shortcut setup guide, Part 4), then sync once."
                      : "Clearing this browser's data erases your tasks. Keep a backup file now and then."}
                </Muted>
              </View>
            </View>
            <Divider />
            <Muted style={{ fontSize: 12 }}>Or keep a backup file yourself:</Muted>
            <Button
              title="Back up tasks"
              kind="secondary"
              icon="share-outline"
              onPress={async () => {
                notify('Backup', await saveBackup(s.exportData()));
              }}
            />
            <Button
              title="Restore from backup"
              kind="secondary"
              icon="download-outline"
              onPress={async () => {
                const text = await pickBackupFile();
                if (!text) return;
                confirmAction('Restore backup?', 'This replaces your current tasks and projects with the ones in the file.', 'Restore', () => {
                  const r = s.importData(text);
                  notify(r.ok ? 'Restored' : 'Could not restore', r.message);
                });
              }}
            />
          </>
        )}
        {!IS_WEB && permission === 'granted' && (
          <Button
            title='Remove the "Paced" calendar'
            kind="secondary"
            icon="close-circle-outline"
            onPress={() =>
              confirmAction('Remove the Paced calendar?', 'All work blocks and deadline events Paced added will disappear. Your own calendars are not touched.', 'Remove', () =>
                s.removeCalendar().catch((e) => notify('Could not remove', String(e)))
              )
            }
          />
        )}
        <Button
          title="Delete all tasks and projects"
          kind="danger"
          icon="trash-outline"
          onPress={() =>
            confirmAction('Delete everything?', 'This removes every task and project from Paced. It cannot be undone.', 'Delete', () => s.resetAll())
          }
        />
      </Card>

      <SectionTitle>How Paced plans</SectionTitle>
      <Card>
        <Muted style={{ lineHeight: 20 }}>
          Paced takes your free time (working hours minus calendar events and lunch, up to your daily limit) and fills it with your tasks, earliest deadline first (spread evenly over the days before each deadline, if that's on), using
          the time each task has left: your estimate minus what the timer has tracked. Once today's share of a task is done, the rest waits
          for tomorrow. Tasks with a deadline show whether they'll make it, when they fall behind, and the latest time you can start. A task
          that uses up its estimate keeps getting time until you say how much longer it needs. Tasks without a deadline get a suggested one: the
          finish time plus a safety margin. Whenever your calendar or tasks change, the plan reshuffles and your "Paced" calendar is
          rewritten.
        </Muted>
      </Card>

      <Pressable
        onPress={() => setNotesOpen(true)}
        accessibilityLabel={`Paced version ${CURRENT_VERSION}. What's new`}
        style={({ pressed }) => ({ alignItems: 'center', paddingVertical: 14, gap: 2, opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={{ color: t.sub, fontSize: 13 }}>Paced · Version {CURRENT_VERSION}</Text>
        <Text style={{ color: t.accent, fontSize: 13, fontWeight: '600' }}>What's new</Text>
      </Pressable>

      <Sheet visible={notesOpen} title="What's new" closeLabel="Done" onClose={() => setNotesOpen(false)}>
        {RELEASES.map((r) => (
          <View key={r.version} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>Version {r.version}</Text>
              <Text style={{ color: t.sub, fontSize: 13 }}>{releaseDate(r.date)}</Text>
            </View>
            {r.notes.map((n, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                <Text style={{ color: t.sub, fontSize: 14, lineHeight: 20 }}>•</Text>
                <Text style={{ color: t.text, fontSize: 14, lineHeight: 20, flex: 1 }}>{n}</Text>
              </View>
            ))}
          </View>
        ))}
      </Sheet>
    </Screen>
  );
}
