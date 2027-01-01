import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextStyle, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { attachDragDown, domNode, isScrolledAway, isTyping, keepTopInView } from './dragDown';
import { statusInfo, useTheme } from './theme';
import type { RiskStatus } from './types';

const IS_WEB_UI = Platform.OS === 'web';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 20, color, style }: { name: IconName; size?: number; color?: string; style?: TextStyle }) {
  const t = useTheme();
  if (name === 'add' || name === 'remove') return <PlusMinus plus={name === 'add'} size={size} color={color ?? t.text} style={style} />;
  // The icon font's own line is about 12% taller than the icon, which pushed icons below the middle of their button. This makes it exactly as tall.
  return <Ionicons name={name} size={size} color={color ?? t.text} style={[{ lineHeight: size }, style]} />;
}

/** Drawn as bars, so it sits exactly in the middle of a round button: a font's rounding is easy to see there. */
function PlusMinus({ plus, size, color, style }: { plus: boolean; size: number; color: string; style?: TextStyle }) {
  const length = 2 * Math.round(size * 0.31);
  const thick = Math.round(size * 0.135) / 2;
  const bar = { position: 'absolute', backgroundColor: color, borderRadius: thick / 2 } as const;
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style as ViewStyle]}>
      <View style={[bar, { width: length, height: thick }]} />
      {plus && <View style={[bar, { width: thick, height: length }]} />}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderRadius: 16, padding: 16 }, style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ fontSize: 32, fontWeight: '800', color: t.text, letterSpacing: -0.5 }}>{children}</Text>;
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: t.sub, textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {children}
      </Text>
      {right}
    </View>
  );
}

export function Muted({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  const t = useTheme();
  return <Text style={[{ color: t.sub, fontSize: 14 }, style]}>{children}</Text>;
}

export function StatusPill({ status, compact }: { status: RiskStatus; compact?: boolean }) {
  const t = useTheme();
  const { label, color } = statusInfo(status, t);
  return (
    <View style={[styles.pill, { backgroundColor: color + '22' }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      {!compact && <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{label}</Text>}
    </View>
  );
}

// Reduce Motion (iPhone Settings → Accessibility → Motion), combined with Paced's own
// Settings → Appearance → Animations (follow the device, always on, or off). One shared listener.
export type MotionPref = 'follow' | 'always' | 'off';
let systemReduce = false;
let motionPref: MotionPref = 'follow';
let reduceMotionNow = false;
let reduceMotionInit = false;
const reduceMotionSubs = new Set<(r: boolean) => void>();
function publish() {
  const r = motionPref === 'always' ? false : motionPref === 'off' ? true : systemReduce;
  if (r === reduceMotionNow) return;
  reduceMotionNow = r;
  reduceMotionSubs.forEach((f) => f(r));
}
/** Called by the store whenever the Animations setting changes. */
export function setMotionPref(pref: MotionPref | undefined) {
  motionPref = pref ?? 'follow';
  publish();
}
/** Right now, should decorative animation be skipped? (for code outside React's render) */
export function motionReduced(): boolean {
  initReduceMotion();
  return reduceMotionNow;
}
function initReduceMotion() {
  if (reduceMotionInit) return;
  reduceMotionInit = true;
  const set = (r: boolean) => {
    systemReduce = r;
    publish();
  };
  if (IS_WEB_UI) {
    const mq = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;
    if (!mq) return;
    set(mq.matches);
    mq.addEventListener?.('change', (e) => set(e.matches));
  } else {
    AccessibilityInfo.isReduceMotionEnabled().then(set).catch(() => {});
    AccessibilityInfo.addEventListener('reduceMotionChanged', set);
  }
}

/** True when decorative animation should be skipped (system Reduce Motion, unless Paced's Animations setting says otherwise). */
export function useReduceMotion(): boolean {
  initReduceMotion();
  const [reduce, setReduce] = useState(reduceMotionNow);
  useEffect(() => {
    reduceMotionSubs.add(setReduce);
    setReduce(reduceMotionNow);
    return () => {
      reduceMotionSubs.delete(setReduce);
    };
  }, []);
  return reduce;
}

/** Animated's native driver doesn't exist on web. */
export const NATIVE_DRIVER = !IS_WEB_UI;

const PRESS_TRANSITION = IS_WEB_UI
  ? ({ transitionProperty: 'transform, opacity', transitionDuration: '140ms', transitionTimingFunction: 'ease' } as unknown as ViewStyle)
  : undefined;

/** Press feedback: shrinks a touch while held, like iPhone buttons. With Reduce Motion it only dims. */
/** Web: colours (text, fill, border) blend into their new value instead of switching (off with Reduce Motion). */
export function blend(ms = 600): ViewStyle | undefined {
  if (!IS_WEB_UI || motionReduced()) return undefined;
  return { transitionProperty: 'color, background-color, border-color', transitionDuration: `${ms}ms`, transitionTimingFunction: 'ease' } as unknown as ViewStyle;
}

/** Laptop or iPad (not a phone): sheets open as a centred card instead of sliding up full screen. */
export function useWideCard(): boolean {
  const { width } = useWindowDimensions();
  if (!IS_WEB_UI || typeof window === 'undefined') return false;
  const s = window.screen;
  return !!s && Math.min(s.width, s.height) >= 600 && width >= 700;
}

const EASE_STANDARD = Easing.bezier(0.4, 0, 0.2, 1);

/** Opens and closes its content smoothly: the height unfolds and it fades in (just shows/hides with Reduce Motion). */
export function Collapse({ open, children, style }: { open: boolean; children: React.ReactNode; style?: ViewStyle }) {
  const reduce = useReduceMotion();
  const [mounted, setMounted] = useState(open);
  const [height, setHeight] = useState(0);
  const [moving, setMoving] = useState(false);
  const a = useRef(new Animated.Value(open ? 1 : 0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce) {
      a.setValue(open ? 1 : 0);
      setMounted(open);
      return;
    }
    if (open) setMounted(true);
    setMoving(true);
    const anim = Animated.timing(a, { toValue: open ? 1 : 0, duration: open ? 280 : 220, easing: EASE_STANDARD, useNativeDriver: false });
    anim.start(({ finished }) => {
      if (!finished) return;
      setMoving(false);
      if (!open) setMounted(false);
    });
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reduce]);
  if (!mounted) return null;
  return (
    <Animated.View
      style={
        moving
          ? { overflow: 'hidden', opacity: height ? a : 0, height: height ? a.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) : 0 }
          : undefined
      }
    >
      <View style={style} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}

/**
 * Its content arrives with a short slide and fade (from `from` px sideways) when `animate` is set.
 * Give it a new `key` to play it again, e.g. when the task it shows changes.
 */
export function SlideIn({ from, animate, children, style }: { from: number; animate: boolean; children: React.ReactNode; style?: ViewStyle }) {
  const reduce = useReduceMotion();
  const play = animate && !reduce && from !== 0;
  const a = useRef(new Animated.Value(play ? 0 : 1)).current;
  useEffect(() => {
    if (!play) return;
    const anim = Animated.timing(a, { toValue: 1, duration: 300, easing: EASE_STANDARD, useNativeDriver: NATIVE_DRIVER });
    anim.start();
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View style={[style, { opacity: a, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

export function pressStyle(pressed: boolean, reduce: boolean, dim = 0.9): ViewStyle {
  if (reduce) return { opacity: pressed ? 0.75 : 1 };
  return { ...PRESS_TRANSITION, opacity: pressed ? dim : 1, transform: [{ scale: pressed ? 0.97 : 1 }] };
}

/**
 * A short value (a stat number) that rolls when it changes: the old one slides up and fades,
 * the new one comes in from below. Just swaps with Reduce Motion on.
 */
export function RollText({ children, style, lineHeight }: { children: string; style?: TextStyle; lineHeight: number }) {
  const reduce = useReduceMotion();
  const [prev, setPrev] = useState<string | null>(null);
  const shown = useRef(children);
  const anim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (children === shown.current) return;
    const old = shown.current;
    shown.current = children;
    if (reduce) {
      anim.setValue(1);
      setPrev(null);
      return;
    }
    setPrev(old);
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start(
      ({ finished }) => finished && setPrev(null),
    );
  }, [children, reduce, anim]);
  const h = lineHeight;
  return (
    <View style={{ height: h, overflow: 'hidden' }}>
      <Animated.Text
        numberOfLines={1}
        style={[style, { lineHeight: h, opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [h * 0.8, 0] }) }] }]}
      >
        {children}
      </Animated.Text>
      {prev !== null && (
        <Animated.Text
          numberOfLines={1}
          style={[
            style,
            {
              lineHeight: h,
              position: 'absolute',
              left: 0,
              top: 0,
              opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -h * 0.8] }) }],
            },
          ]}
        >
          {prev}
        </Animated.Text>
      )}
    </View>
  );
}

/** Progress bar. Changes glide (a running timer, logged time) instead of jumping. */
export function Progress({ value, color }: { value: number; color?: string }) {
  const t = useTheme();
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const reduce = useReduceMotion();
  const anim = useRef(new Animated.Value(v)).current;
  useEffect(() => {
    if (reduce) {
      anim.stopAnimation();
      anim.setValue(v);
      return;
    }
    // width can't use the native driver
    const a = Animated.timing(anim, { toValue: v, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [v, reduce, anim]);
  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: t.border, overflow: 'hidden' }}>
      <Animated.View style={{ width, height: '100%', backgroundColor: color ?? t.accent, borderRadius: 3 }} />
    </View>
  );
}

/**
 * An icon that turns into the next one when it changes (play ⇄ pause): the old one spins away
 * and shrinks while the new one turns in. Just swaps with Reduce Motion on.
 */
export function SwapIcon({ name, size, color, style }: { name: IconName; size: number; color: string; style?: ViewStyle }) {
  const reduce = useReduceMotion();
  const [prev, setPrev] = useState<IconName | null>(null);
  const shown = useRef(name);
  const anim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (name === shown.current) return;
    const old = shown.current;
    shown.current = name;
    if (reduce) {
      setPrev(null);
      anim.setValue(1);
      return;
    }
    setPrev(old);
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(
      ({ finished }) => finished && setPrev(null),
    );
  }, [name, reduce, anim]);
  return (
    <View style={[{ width: size, height: size }, style]}>
      {prev && (
        <Animated.View
          style={{
            position: 'absolute',
            opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [
              { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) },
              { rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) },
            ],
          }}
        >
          <Icon name={prev} size={size} color={color} />
        </Animated.View>
      )}
      <Animated.View
        style={{
          opacity: anim,
          transform: [
            { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
            { rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
          ],
        }}
      >
        <Icon name={name} size={size} color={color} />
      </Animated.View>
    </View>
  );
}

/**
 * A bar that floats at the bottom of a screen (above the tab bar): slides up when shown and slips
 * away when hidden, keeping its last content while it leaves. Put it after the Screen in a flex:1 View.
 */
export function FloatingBar({ children }: { children: React.ReactNode | null }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const visible = children !== null && children !== undefined && children !== false;
  const last = useRef<React.ReactNode>(children);
  if (visible) last.current = children;
  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    if (visible) setMounted(true);
    const a = Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: reduce ? 0 : visible ? 320 : 240,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: NATIVE_DRIVER,
    });
    a.start(({ finished }) => finished && !visible && setMounted(false));
    return () => a.stop();
  }, [visible, reduce, anim]);
  if (!mounted) return null;
  return (
    <Animated.View
      pointerEvents={visible ? 'box-none' : 'none'}
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 14,
        alignItems: 'center',
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [70, 0] }) }],
      }}
    >
      <View
        style={{
          width: '100%',
          maxWidth: 648,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 12,
          paddingHorizontal: 14,
          borderRadius: 14,
          backgroundColor: t.card,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: t.border,
          boxShadow: t.dark ? '0 6px 20px rgba(0,0,0,0.45)' : '0 6px 20px rgba(0,0,0,0.12)',
        }}
      >
        {last.current}
      </View>
    </Animated.View>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'soft' | 'secondary' | 'danger' | 'plain';
  icon?: IconName;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const bg = kind === 'primary' ? t.accent : kind === 'soft' ? t.accent + '1F' : kind === 'secondary' ? t.cardAlt : kind === 'danger' ? t.danger + '1A' : 'transparent';
  const fg = kind === 'primary' ? t.accentText : kind === 'danger' ? t.danger : t.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        disabled ? { opacity: 0.4 } : pressStyle(pressed, reduce, 0.85),
        kind === 'secondary' && { borderWidth: StyleSheet.hairlineWidth, borderColor: t.border },
        style,
      ]}
    >
      {icon && <SwapIcon name={icon} size={18} color={fg} style={{ marginRight: 6 }} />}
      <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

/** On/off switch in the theme colour with a white knob, like iPhone's (react-native-web's own knob is always teal). */
export function Toggle({ value, onValueChange, label }: { value: boolean; onValueChange: (on: boolean) => void; label: string }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) return x.setValue(value ? 1 : 0);
    const anim = Animated.timing(x, { toValue: value ? 1 : 0, duration: 200, easing: EASE_STANDARD, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [value, reduce, x]);
  const onSpace = (e: { key: string; preventDefault(): void }) => {
    if (e.key !== ' ') return;
    e.preventDefault();
    onValueChange(!value);
  };
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      aria-checked={value}
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => onValueChange(!value)}
      // Space flips a switch on a laptop too (Pressable only handles Enter for this role)
      {...((IS_WEB_UI ? { onKeyDown: onSpace } : {}) as object)}
      style={{ width: 50, height: 30, borderRadius: 15, padding: 2, backgroundColor: t.dark ? '#3A3A3E' : '#DEDEE3', overflow: 'hidden' }}
    >
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.accent, opacity: x }} />
      <Animated.View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: '#FFFFFF',
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 3,
          shadowOffset: { width: 0, height: 1 },
          transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }],
        }}
      />
    </Pressable>
  );
}

export function RoundButton({
  icon,
  onPress,
  color,
  filled,
  size = 40,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  /** What it does, for VoiceOver. */
  label?: string;
  color?: string;
  filled?: boolean;
  size?: number;
}) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const c = color ?? t.accent;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: filled ? c : c + '1F',
        },
        pressStyle(pressed, reduce, 0.8),
      ]}
    >
      <SwapIcon name={icon} size={2 * Math.round(size * 0.24)} color={filled ? t.accentText : c} />
    </Pressable>
  );
}

type ChipBox = { x: number; y: number; w: number; h: number };
const GLIDE = 'cubic-bezier(.4,0,.2,1)';

/**
 * A row of chips where one is picked: the highlight glides from the old choice to the new one
 * (web, unless Animations is off). With no match for `value`, nothing is highlighted.
 */
export function ChipGroup<K extends string | number>({
  options,
  value,
  onChange,
  style,
}: {
  options: { key: K; label: string; color?: string }[];
  value: K | undefined;
  onChange: (key: K) => void;
  style?: ViewStyle;
}) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const [boxes, setBoxes] = useState<Record<string, ChipBox>>({});
  const [ready, setReady] = useState(false);
  const sel = options.find((o) => o.key === value);
  const box = sel ? boxes[String(sel.key)] : undefined;
  const c = sel?.color ?? t.accent;
  useEffect(() => {
    if (!box || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [box, ready]);
  const glide =
    IS_WEB_UI && ready && !reduce
      ? ({ transitionProperty: 'transform, width, height, background-color, border-color', transitionDuration: '300ms', transitionTimingFunction: GLIDE } as unknown as ViewStyle)
      : undefined;
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]}>
      {options.map((o) => {
        const k = String(o.key);
        const on = o.key === value;
        const oc = o.color ?? t.accent;
        return (
          <Pressable
            key={k}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onLayout={(e) => {
              const { x, y, width: w, height: h } = e.nativeEvent.layout;
              setBoxes((b) => (b[k] && b[k].x === x && b[k].y === y && b[k].w === w && b[k].h === h ? b : { ...b, [k]: { x, y, w, h } }));
            }}
            style={({ pressed }) => [
              styles.chip,
              { borderColor: on ? (box ? 'transparent' : oc) : t.border, backgroundColor: t.card },
              pressStyle(pressed, reduce),
            ]}
          >
            <Text style={{ color: on ? oc : t.text, fontWeight: on ? '700' : '500', fontSize: 14 }}>{o.label}</Text>
          </Pressable>
        );
      })}
      {box && (
        <View
          pointerEvents="none"
          style={[
            styles.chip,
            {
              position: 'absolute',
              left: 0,
              top: 0,
              width: box.w,
              height: box.h,
              borderColor: c,
              backgroundColor: c + '22',
              transform: [{ translateX: box.x }, { translateY: box.y }],
            },
            glide,
          ]}
        />
      )}
    </View>
  );
}

export function Chip({ label, selected, onPress, color }: { label: string; selected: boolean; onPress: () => void; color?: string }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const c = color ?? t.accent;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: selected ? c : t.border, backgroundColor: selected ? c + '22' : t.card },
        pressStyle(pressed, reduce),
      ]}
    >
      <Text style={{ color: selected ? c : t.text, fontWeight: selected ? '700' : '500', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Empty({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24 }}>
      <Icon name={icon} size={36} color={t.faint} />
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 17, marginTop: 10 }}>{title}</Text>
      <Text style={{ color: t.sub, textAlign: 'center', marginTop: 4, lineHeight: 20 }}>{body}</Text>
    </View>
  );
}

// react-native-web only turns keyframes into CSS from a stylesheet; same timing as its own Modal slide
const sheetIn = StyleSheet.create({
  slide: {
    animationKeyframes: { '0%': { transform: 'translateY(100%)' }, '100%': { transform: 'translateY(0%)' } },
    animationDuration: '300ms',
    animationTimingFunction: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
  } as ViewStyle,
});

/**
 * A sheet slides in from below, and its first text box gets the keyboard straight away. iPhone then scrolls to
 * wherever that box is right after, which used to be off the bottom of the screen, mid-slide: you ended up
 * below the title. So the sheet starts (invisibly) where it will end up, and slides in a moment later.
 */
function SheetIn({ children }: { children: React.ReactNode }) {
  const [sliding, setSliding] = useState(!IS_WEB_UI);
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!IS_WEB_UI) return;
    const h = setTimeout(() => setSliding(true), isTyping(ref.current as unknown as HTMLElement) ? 80 : 0);
    return () => clearTimeout(h);
  }, []);
  return <View ref={ref} style={[{ flex: 1 }, IS_WEB_UI && (sliding ? sheetIn.slide : { opacity: 0 })]}>{children}</View>;
}

/** Full-height iOS page sheet with a header bar. */
export function Sheet({
  visible,
  title,
  onClose,
  onSave,
  saveLabel = 'Save',
  saveDisabled,
  dirty = false,
  closeLabel = 'Cancel',
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSave?: () => void;
  saveLabel?: string;
  saveDisabled?: boolean;
  /** Unsaved changes: swiping down asks before throwing them away. */
  dirty?: boolean;
  closeLabel?: string;
  children: React.ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<React.ComponentRef<typeof View>>(null);
  const headerRef = useRef<React.ComponentRef<typeof View>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [askDiscard, setAskDiscard] = useState(false);
  const latest = useRef({ dirty, onClose });
  latest.current = { dirty, onClose };

  // Laptop / iPad: a centred card that fades and rises in over a dimmed page; it fades out the same way.
  const card = useWideCard();
  const reduce = useReduceMotion();
  const [cardShown, setCardShown] = useState(visible);
  const cardIn = useRef(new Animated.Value(visible ? 1 : 0)).current;
  // While the card fades out, keep showing what it showed (the editor may already have cleared it).
  const kept = useRef({ title, children, onSave, saveLabel, closeLabel });
  if (visible) kept.current = { title, children, onSave, saveLabel, closeLabel };
  useEffect(() => {
    if (!card) return;
    if (visible) {
      setAskDiscard(false);
      setCardShown(true);
      if (reduce) return cardIn.setValue(1);
      cardIn.setValue(0);
      Animated.timing(cardIn, { toValue: 1, duration: 240, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: false }).start();
    } else {
      if (reduce) {
        cardIn.setValue(0);
        return setCardShown(false);
      }
      Animated.timing(cardIn, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: false }).start(({ finished }) => finished && setCardShown(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, card]);

  // Web: drag the sheet down (from the top bar, or anywhere while scrolled to the top) to close it.
  useEffect(() => {
    if (!IS_WEB_UI || !visible || card) return;
    setAskDiscard(false);
    let detach: (() => void) | undefined;
    let release: (() => void) | undefined;
    let tries = 0;
    const setup = () => {
      const sheet = sheetRef.current as unknown as HTMLElement | null;
      const header = headerRef.current as unknown as HTMLElement | null;
      const scroll = domNode(scrollRef.current);
      if (!sheet || !header || !scroll) {
        if (tries++ < 20) raf = requestAnimationFrame(setup);
        return;
      }
      sheet.style.transform = '';
      const place = (px: number, animate: boolean) => {
        sheet.style.transition = animate ? 'transform .22s ease-out' : 'none';
        sheet.style.transform = px ? `translateY(${px}px)` : '';
      };
      release = keepTopInView(sheet);
      detach = attachDragDown(sheet, {
        // While you type, a swipe is for looking around: only the top bar closes, and only when it's in view.
        canStart: (target) => !isScrolledAway() && (header.contains(target as Node) || (scroll.scrollTop <= 0 && !isTyping(sheet))),
        onMove: (dy) => place(latest.current.dirty ? dy * 0.35 : dy, false),
        onEnd: (dy, v) => {
          const dismiss = dy > 120 || (v > 0.5 && dy > 30);
          if (dismiss && !latest.current.dirty) {
            place(window.innerHeight, true);
            setTimeout(() => latest.current.onClose(), 200);
            return;
          }
          place(0, true);
          if (dismiss) setAskDiscard(true);
        },
      });
    };
    let raf = requestAnimationFrame(setup);
    return () => {
      cancelAnimationFrame(raf);
      release?.();
      detach?.();
    };
  }, [visible, card]);

  const shown = card && !visible ? kept.current : { title, children, onSave, saveLabel, closeLabel };
  const body = (
    <>
      <View ref={headerRef} style={{ backgroundColor: t.card, borderBottomColor: t.border, borderBottomWidth: StyleSheet.hairlineWidth }}>
        {IS_WEB_UI && !card && <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: t.faint, opacity: 0.5, marginTop: 6 }} />}
        <View style={[styles.sheetHeader, IS_WEB_UI && !card && { paddingTop: 8 }, { width: '100%', maxWidth: 712, alignSelf: 'center' }]}>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={{ color: t.accent, fontSize: 17 }}>{shown.closeLabel}</Text>
          </Pressable>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{shown.title}</Text>
          {shown.onSave ? (
            <Pressable onPress={shown.onSave} hitSlop={10} disabled={saveDisabled}>
              <Text style={{ color: t.accent, fontSize: 17, fontWeight: '700', opacity: saveDisabled ? 0.35 : 1 }}>{shown.saveLabel}</Text>
            </Pressable>
          ) : (
            <View style={{ width: 50 }} />
          )}
        </View>
      </View>
        {askDiscard && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: t.cardAlt }}>
            <Text style={{ color: t.text, fontSize: 15, flex: 1 }}>Discard your changes?</Text>
            <Pressable onPress={() => setAskDiscard(false)} hitSlop={8}>
              <Text style={{ color: t.accent, fontSize: 15, fontWeight: '600' }}>Keep editing</Text>
            </Pressable>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={{ color: t.danger, fontSize: 15, fontWeight: '700' }}>Discard</Text>
            </Pressable>
          </View>
        )}
        <ScrollView
          ref={scrollRef}
          style={card ? { flexShrink: 1 } : undefined}
          contentContainerStyle={{ padding: 16, paddingBottom: card ? 24 : insets.bottom + 40, gap: 16, width: '100%', maxWidth: 680, alignSelf: 'center' }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {shown.children}
        </ScrollView>
    </>
  );

  if (card) {
    return (
      <Modal visible={cardShown} animationType="none" transparent onRequestClose={onClose}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Animated.View
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000', opacity: cardIn.interpolate({ inputRange: [0, 1], outputRange: [0, t.dark ? 0.55 : 0.28] }) }}
          >
            <Pressable style={{ flex: 1 }} accessibilityLabel="Close" onPress={() => (dirty ? setAskDiscard(true) : onClose())} />
          </Animated.View>
          <Animated.View
            ref={sheetRef}
            style={{
              width: '100%',
              maxWidth: 640,
              maxHeight: '88%',
              backgroundColor: t.bg,
              borderRadius: 18,
              overflow: 'hidden',
              borderWidth: t.dark ? StyleSheet.hairlineWidth : 0,
              borderColor: t.border,
              opacity: cardIn,
              transform: [
                { translateY: cardIn.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
                { scale: cardIn.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) },
              ],
            }}
          >
            {body}
          </Animated.View>
        </View>
      </Modal>
    );
  }

  return (
    // On the web SheetIn brings it in; the Modal only slides it out.
    <Modal visible={visible} animationType={IS_WEB_UI && visible ? 'none' : 'slide'} presentationStyle="pageSheet" transparent={IS_WEB_UI} onRequestClose={onClose}>
      <SheetIn>
        <View ref={sheetRef} style={{ flex: 1, backgroundColor: t.bg }}>
          {body}
        </View>
      </SheetIn>
    </Modal>
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.sub, fontSize: 13, fontWeight: '600', marginBottom: 8 }}>{children}</Text>;
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginVertical: 12 }} />;
}

const styles = StyleSheet.create({
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 8, paddingHorizontal: 4 },
  pill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, gap: 5, alignSelf: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 13, paddingHorizontal: 18, borderRadius: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
});
