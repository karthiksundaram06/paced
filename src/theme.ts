import { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { shadesOf } from './colours';
import type { RiskStatus } from './types';

export interface Theme {
  dark: boolean;
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  sub: string;
  faint: string;
  border: string;
  accent: string;
  accentText: string;
  danger: string;
  warn: string;
  ok: string;
  busy: string;
  /** Countdowns in words, without red or orange (Settings → Appearance → Countdown). */
  calm: boolean;
  /** Red and orange for a deadline that needs you; grey when calm. */
  alarm: string;
  caution: string;
}
type Base = Omit<Theme, 'calm' | 'alarm' | 'caution'>;

const light: Base = {
  dark: false,
  bg: '#F2F2F7',
  card: '#FFFFFF',
  cardAlt: '#F7F7FA',
  text: '#111114',
  sub: '#5E5E66',
  faint: '#9A9AA3',
  border: '#E3E3E8',
  accent: '#4F46E5',
  accentText: '#FFFFFF',
  danger: '#DC2626',
  warn: '#D97706',
  ok: '#16A34A',
  busy: '#C7C7CF',
};

const dark: Base = {
  dark: true,
  bg: '#000000',
  card: '#1C1C1E',
  cardAlt: '#26262A',
  text: '#F4F4F6',
  sub: '#A1A1AA',
  faint: '#6B6B73',
  border: '#2E2E33',
  accent: '#818CF8',
  accentText: '#0B0B12',
  danger: '#F87171',
  warn: '#FBBF24',
  ok: '#4ADE80',
  busy: '#4A4A52',
};

export const AccentContext = createContext<string>('indigo');
/** Settings → Appearance → Theme: follow the device ('system'), or always light or dark. */
export const AppearanceContext = createContext<'system' | 'light' | 'dark'>('system');
/** The minute of the day, for the one theme that follows the clock (Daylight). */
export const ClockContext = createContext(0);

function useColours(): Base {
  const device = useColorScheme();
  const appearance = useContext(AppearanceContext);
  const scheme = appearance === 'system' ? device : appearance;
  const accentKey = useContext(AccentContext);
  const minute = useContext(ClockContext);
  return useMemo(() => {
    const base = scheme === 'dark' ? dark : light;
    return { ...base, ...shadesOf(accentKey, base.dark, minute) };
  }, [scheme, accentKey, minute]);
}

/** Settings → Appearance → Countdown → Words: no numbers, and nothing red or orange. */
export const CalmContext = createContext(false);

export function useTheme(): Theme {
  const c = useColours();
  const calm = useContext(CalmContext);
  return useMemo(() => ({ ...c, calm, alarm: calm ? c.sub : c.danger, caution: calm ? c.sub : c.warn }), [c, calm]);
}

export const PROJECT_COLORS = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#8B5CF6', '#64748B'];

export function statusInfo(status: RiskStatus, t: Theme): { label: string; color: string } {
  switch (status) {
    case 'done':
      return { label: 'Done', color: t.ok };
    case 'ok':
      return { label: 'On track', color: t.ok };
    case 'tight':
      return { label: 'Tight', color: t.caution };
    case 'behind':
      return { label: 'Behind', color: t.caution };
    case 'overrun':
      return { label: 'Needs more time', color: t.caution };
    case 'late':
      return { label: 'At risk', color: t.alarm };
    case 'overdue':
      return { label: 'Deadline passed', color: t.alarm };
    case 'unscheduled':
      return { label: "Doesn't fit", color: t.alarm };
    default:
      return { label: 'No deadline', color: t.faint };
  }
}
