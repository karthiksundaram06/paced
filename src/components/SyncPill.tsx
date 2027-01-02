import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { relative } from '../format';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Icon, NATIVE_DRIVER, useReduceMotion } from '../ui';

const capitalize = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** A hand-off that never came back (shortcut cancelled) stops spinning after this. */
const SPIN_MAX = 2 * 60 * 1000;

/** Today header: last sync time; tap to sync. While a sync runs, the arrow turns. */
export function SyncPill() {
  const t = useTheme();
  const s = useStore();
  const reduce = useReduceMotion();
  const { now, sync, busyUpdatedAt } = s;
  const pending = !!sync.pendingPaste;
  const spinning = pending && !!sync.lastSyncAt && now - sync.lastSyncAt < SPIN_MAX;

  const rot = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce || !spinning) return;
    rot.setValue(0);
    const loop = Animated.loop(Animated.timing(rot, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }));
    loop.start();
    return () => {
      loop.stop();
      // Finish the turn it's on instead of snapping back.
      rot.stopAnimation((v) => {
        const left = 1 - (v % 1);
        rot.setValue(v % 1);
        Animated.timing(rot, { toValue: 1, duration: 250 + 450 * left, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start(() =>
          rot.setValue(0),
        );
      });
    };
  }, [spinning, reduce, rot]);
  const rotate = rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Pressable
      onPress={s.syncNow}
      accessibilityLabel={busyUpdatedAt ? `Synced ${relative(busyUpdatedAt, now)}. Sync calendar` : 'Sync calendar'}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: t.card,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
        marginBottom: 6,
      }}
    >
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: pending ? t.caution : t.ok }} />
      <Text style={{ color: t.sub, fontSize: 12 }}>
        {pending ? 'Syncing…' : busyUpdatedAt ? capitalize(relative(busyUpdatedAt, now)) : 'Sync'}
      </Text>
      <Animated.View style={{ width: 15, height: 15, alignItems: 'center', justifyContent: 'center', transform: [{ rotate }] }}>
        <Icon name="refresh" size={15} color={t.accent} />
      </Animated.View>
    </Pressable>
  );
}
