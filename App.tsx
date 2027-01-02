import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalmProvider } from './src/components/Countdown';
import { ProjectEditor } from './src/components/ProjectEditor';
import { ShortcutGuide } from './src/components/ShortcutGuide';
import { SideNav, useNavLayout } from './src/components/SideNav';
import { TaskEditor } from './src/components/TaskEditor';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TasksScreen } from './src/screens/TasksScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { StoreProvider, useStore } from './src/store';
import { AccentContext, AppearanceContext, ClockContext, useTheme } from './src/theme';
import type { Project, Task } from './src/types';
import { Icon, type IconName } from './src/ui';

type Tab = 'today' | 'tasks' | 'settings';

const TABS: { key: Tab; label: string; icon: IconName; iconActive: IconName }[] = [
  { key: 'today', label: 'Today', icon: 'today-outline', iconActive: 'today' },
  { key: 'tasks', label: 'Tasks', icon: 'checkbox-outline', iconActive: 'checkbox' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline', iconActive: 'settings' },
];

function Main() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { loaded, plan, tasks, timer } = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const nav = useNavLayout();
  const [taskEditor, setTaskEditor] = useState<{ task: Task | null; projectId?: string; title?: string; deadlineFirst?: boolean } | null>(null);
  const [projectEditor, setProjectEditor] = useState<{ project: Project | null } | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const openGuide = () => setGuideOpen(true);
  // Never auto-sync (which leaves Safari for a moment) while an editor is open.
  const { setUiBusy, sharedAdd, clearSharedAdd } = useStore();
  const editorOpen = !!taskEditor || !!projectEditor || guideOpen;
  // Web: the page behind the app (seen when scrolling past the ends) and the browser's own controls follow the chosen theme.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.body.style.background = t.bg;
    document.documentElement.style.colorScheme = t.dark ? 'dark' : 'light';
  }, [t.bg, t.dark]);
  useEffect(() => setUiBusy(editorOpen), [editorOpen, setUiBusy]);
  // Shared from another app (Share → Add to Paced): a new task, name filled in, deadline first.
  useEffect(() => {
    if (!sharedAdd) return;
    setProjectEditor(null);
    setGuideOpen(false);
    setTaskEditor({ task: null, title: sharedAdd.title, deadlineFirst: true });
    clearSharedAdd();
  }, [sharedAdd, clearSharedAdd]);

  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <ActivityIndicator />
      </View>
    );
  }

  const openTask = (task: Task) => setTaskEditor({ task });
  const newTask = (projectId?: string, title?: string) => setTaskEditor({ task: null, projectId, title });
  const openProject = (project: Project) => setProjectEditor({ project });

  const atRisk = tasks.filter((x) => !x.done && ['late', 'overdue', 'unscheduled'].includes(plan.tasks[x.id]?.status)).length;
  // Keep the editor showing the latest version of the task (e.g. tracked time while the timer runs).
  const editingTask = taskEditor?.task ? tasks.find((x) => x.id === taskEditor.task!.id) ?? null : null;

  const side = nav !== 'bottom';
  // A dot on Today while you're elsewhere: green for a running timer, red when a deadline is at risk.
  const badgeOf = (key: Tab) => (key !== 'today' || tab === 'today' ? false : timer ? t.ok : atRisk > 0 && !t.calm ? t.danger : false);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, flexDirection: side ? 'row' : 'column' }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      {side && <SideNav layout={nav} items={TABS.map((x) => ({ ...x, badge: badgeOf(x.key) }))} active={tab} onSelect={(k) => setTab(k as Tab)} />}
      <View style={{ flex: 1 }}>
        {tab === 'today' && <TodayScreen onOpenTask={openTask} onOpenProject={openProject} onNewTask={() => newTask()} onOpenGuide={openGuide} />}
        {tab === 'tasks' && (
          <TasksScreen onOpenTask={openTask} onNewTask={newTask} onOpenProject={openProject} onNewProject={() => setProjectEditor({ project: null })} />
        )}
        {tab === 'settings' && <SettingsScreen onOpenGuide={openGuide} />}
      </View>

      {!side && <View
        style={{
          flexDirection: 'row',
          borderTopWidth: 0.5,
          borderTopColor: t.border,
          backgroundColor: t.card,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 8,
        }}
      >
        {TABS.map((x) => {
          const active = tab === x.key;
          const badge = badgeOf(x.key);
          return (
            <Pressable key={x.key} onPress={() => setTab(x.key)} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
              <View>
                <Icon name={active ? x.iconActive : x.icon} size={24} color={active ? t.accent : t.faint} />
                {badge && (
                  <View
                    style={{
                      position: 'absolute',
                      right: -4,
                      top: -2,
                      width: 9,
                      height: 9,
                      borderRadius: 5,
                      backgroundColor: badge,
                    }}
                  />
                )}
              </View>
              <Text style={{ fontSize: 11, color: active ? t.accent : t.faint, fontWeight: active ? '700' : '500' }}>{x.label}</Text>
            </Pressable>
          );
        })}
      </View>}

      <TaskEditor
        visible={!!taskEditor}
        task={editingTask}
        defaultProjectId={taskEditor?.projectId}
        initialTitle={taskEditor?.title}
        deadlineFirst={taskEditor?.deadlineFirst}
        onClose={() => setTaskEditor(null)}
      />
      <ShortcutGuide visible={guideOpen} onClose={() => setGuideOpen(false)} />
      <ProjectEditor visible={!!projectEditor} project={projectEditor?.project ?? null} onClose={() => setProjectEditor(null)} />
    </View>
  );
}

/** Hands the chosen accent colour to every screen. */
function Themed() {
  const { settings, now } = useStore();
  const at = new Date(now);
  // Daylight moves along every 10 minutes; the other colours don't need the time.
  const minute = settings.accent === 'daylight' ? at.getHours() * 60 + Math.floor(at.getMinutes() / 10) * 10 : 0;
  // Web: the chosen font is applied by CSS in public/index.html via <body data-font="…">.
  useEffect(() => {
    if (Platform.OS === 'web') document.body.dataset.font = settings.font ?? 'system';
  }, [settings.font]);
  return (
    <AppearanceContext.Provider value={settings.appearance ?? 'system'}>
      <AccentContext.Provider value={settings.accent ?? 'indigo'}>
        <ClockContext.Provider value={minute}>
          <Main />
        </ClockContext.Provider>
      </AccentContext.Provider>
    </AppearanceContext.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <CalmProvider>
          <Themed />
        </CalmProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
