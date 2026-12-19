import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { Icon, motionReduced, type IconName } from '../ui';

export type NavItem = { key: string; label: string; icon: IconName; iconActive: IconName; badge?: string | false };
export type NavLayout = 'bottom' | 'rail' | 'full';

const FULL_W = 220;
const RAIL_W = 84;
const PREF_KEY = 'paced:nav'; // 'closed' = you hid the sidebar on this device

/**
 * Laptops, iPads and tablets get the tabs down the left side; phones keep them at the bottom.
 * A phone is any screen whose short side is under 600 pt, so an iPhone on its side stays a phone.
 * Wide windows get a sidebar with names, narrower ones (iPad upright, or with Safari's own sidebar open) a slim rail.
 */
export function useNavLayout(): NavLayout {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'bottom';
  const s = window.screen;
  const shortSide = s ? Math.min(s.width, s.height) : 0;
  if (shortSide < 600 || width < 700) return 'bottom';
  return width >= 1000 ? 'full' : 'rail';
}

const readPref = () => {
  try {
    return window.localStorage.getItem(PREF_KEY) === 'closed';
  } catch {
    return false;
  }
};
const writePref = (closed: boolean) => {
  try {
    if (closed) window.localStorage.setItem(PREF_KEY, 'closed');
    else window.localStorage.removeItem(PREF_KEY);
  } catch {
    // storage unavailable: it just won't be remembered
  }
};
const ease = (props: string): ViewStyle | undefined =>
  Platform.OS === 'web' && !motionReduced()
    ? ({ transitionProperty: props, transitionDuration: '180ms', transitionTimingFunction: 'ease' } as unknown as ViewStyle)
    : undefined;

/** The tabs, with one highlight that glides to the tab you pick (instead of jumping). */
function NavList({ items, active, onPick, wide }: { items: NavItem[]; active: string; onPick: (key: string) => void; wide: boolean }) {
  const t = useTheme();
  const [boxes, setBoxes] = useState<Record<string, { y: number; h: number }>>({});
  const [ready, setReady] = useState(false);
  const box = boxes[active];
  useEffect(() => {
    if (!box || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [box, ready]);
  return (
    <View style={{ gap: wide ? 4 : 10 }}>
      {box && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: box.h,
            borderRadius: 12,
            backgroundColor: t.accent + '1F',
            transform: [{ translateY: box.y }],
            ...(ready && Platform.OS === 'web' && !motionReduced()
              ? ({ transitionProperty: 'transform, height', transitionDuration: '300ms', transitionTimingFunction: 'cubic-bezier(.4,0,.2,1)' } as unknown as ViewStyle)
              : undefined),
          }}
        />
      )}
      {items.map((x) => {
        const on = active === x.key;
        const color = on ? t.accent : t.sub;
        const dot = x.badge ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: x.badge }} /> : null;
        return (
          <Pressable
            key={x.key}
            onPress={() => onPick(x.key)}
            onLayout={(e) => {
              const { y, height: h } = e.nativeEvent.layout;
              setBoxes((b) => (b[x.key] && b[x.key].y === y && b[x.key].h === h ? b : { ...b, [x.key]: { y, h } }));
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={x.label}
            style={({ pressed }) => ({
              flexDirection: wide ? 'row' : 'column',
              alignItems: 'center',
              gap: wide ? 12 : 3,
              paddingVertical: wide ? 10 : 8,
              paddingHorizontal: wide ? 10 : 0,
              borderRadius: 12,
              backgroundColor: on ? (box ? 'transparent' : t.accent + '1F') : pressed ? t.cardAlt : 'transparent',
            })}
          >
            <View>
              <Icon name={on ? x.iconActive : x.icon} size={wide ? 22 : 24} color={color} />
              {!wide && dot && <View style={{ position: 'absolute', right: -4, top: -2 }}>{dot}</View>}
            </View>
            <Text numberOfLines={1} style={{ flex: wide ? 1 : undefined, color, fontSize: wide ? 15 : 11, fontWeight: on ? '700' : '500' }}>
              {x.label}
            </Text>
            {wide && dot}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Wide window: a sidebar you can hide to the slim rail with the button at its top (remembered on this device).
 * Narrow window: the slim rail; its button slides the full sidebar over the page until you pick a tab or tap outside.
 * When Safari's own sidebar opens on an iPad, the page gets narrower, so Paced moves to the rail by itself.
 */
export function SideNav({ items, active, onSelect, layout }: { items: NavItem[]; active: string; onSelect: (key: string) => void; layout: 'rail' | 'full' }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const [hidden, setHidden] = useState(readPref);
  const [drawer, setDrawer] = useState(false);
  const [drawerIn, setDrawerIn] = useState(false);
  const pinned = layout === 'full';
  const full = pinned && !hidden;

  useEffect(() => {
    if (pinned) setDrawer(false);
  }, [pinned]);
  useEffect(() => {
    if (!drawer) return setDrawerIn(false);
    const id = requestAnimationFrame(() => setDrawerIn(true));
    return () => cancelAnimationFrame(id);
  }, [drawer]);

  const toggle = () => {
    if (pinned) {
      setHidden(!hidden);
      writePref(!hidden);
    } else setDrawer(!drawer);
  };
  const pick = (k: string) => {
    onSelect(k);
    setDrawer(false);
  };

  const button = (open: boolean) => (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={open ? 'Hide sidebar' : 'Show sidebar'}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: open ? undefined : 'center',
        backgroundColor: pressed ? t.cardAlt : 'transparent',
      })}
    >
      <Icon name={open ? 'chevron-back' : 'chevron-forward'} size={20} color={t.sub} />
    </Pressable>
  );

  const list = (wide: boolean) => <NavList items={items} active={active} onPick={pick} wide={wide} />;

  const panel = (wide: boolean) => (
    <>
      {wide ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 10, marginBottom: 14 }}>
          <Text style={{ flex: 1, color: t.text, fontSize: 22, fontWeight: '800' }}>Paced</Text>
          {button(true)}
        </View>
      ) : (
        <View style={{ marginBottom: 4 }}>{button(false)}</View>
      )}
      {list(wide)}
    </>
  );

  return (
    <View style={{ width: full ? FULL_W : RAIL_W, zIndex: 10, ...ease('width') }}>
      <View
        style={{
          flex: 1,
          overflow: 'hidden',
          backgroundColor: t.card,
          borderRightWidth: 0.5,
          borderRightColor: t.border,
          paddingTop: insets.top + 20,
          paddingHorizontal: full ? 12 : 8,
          gap: full ? 4 : 10,
        }}
      >
        {panel(full)}
      </View>

      {drawer && (
        <>
          <Pressable
            onPress={() => setDrawer(false)}
            accessibilityLabel="Close sidebar"
            style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: winW, backgroundColor: '#000', opacity: drawerIn ? 0.25 : 0, ...ease('opacity') }}
          />
          <View
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: FULL_W,
              backgroundColor: t.card,
              borderRightWidth: 0.5,
              borderRightColor: t.border,
              paddingTop: insets.top + 20,
              paddingHorizontal: 12,
              gap: 4,
              shadowColor: '#000',
              shadowOpacity: 0.18,
              shadowRadius: 16,
              transform: [{ translateX: drawerIn ? 0 : -FULL_W }],
              ...ease('transform'),
            }}
          >
            {panel(true)}
          </View>
        </>
      )}
    </View>
  );
}
