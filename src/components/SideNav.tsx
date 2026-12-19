import React from 'react';
import { Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { Icon, type IconName } from '../ui';

export type NavItem = { key: string; label: string; icon: IconName; iconActive: IconName; badge?: string | false };
export type NavLayout = 'bottom' | 'rail' | 'full';

/**
 * Laptops, iPads and tablets get the tabs down the left side; phones keep them at the bottom.
 * A phone is any screen whose short side is under 600 pt, so an iPhone on its side stays a phone.
 * Wide windows get a sidebar with names, narrower ones (iPad upright) a slim rail.
 */
export function useNavLayout(): NavLayout {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'bottom';
  const s = window.screen;
  const shortSide = s ? Math.min(s.width, s.height) : 0;
  if (shortSide < 600 || width < 700) return 'bottom';
  return width >= 1000 ? 'full' : 'rail';
}

export function SideNav({ items, active, onSelect, layout }: { items: NavItem[]; active: string; onSelect: (key: string) => void; layout: 'rail' | 'full' }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const full = layout === 'full';
  return (
    <View
      style={{
        width: full ? 220 : 84,
        backgroundColor: t.card,
        borderRightWidth: 0.5,
        borderRightColor: t.border,
        paddingTop: insets.top + 20,
        paddingHorizontal: full ? 12 : 8,
        gap: full ? 4 : 10,
      }}
    >
      {full && <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', paddingHorizontal: 10, marginBottom: 14 }}>Paced</Text>}
      {items.map((x) => {
        const on = active === x.key;
        const color = on ? t.accent : t.sub;
        const dot = x.badge ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: x.badge }} /> : null;
        return (
          <Pressable
            key={x.key}
            onPress={() => onSelect(x.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={x.label}
            style={({ pressed }) => ({
              flexDirection: full ? 'row' : 'column',
              alignItems: 'center',
              gap: full ? 12 : 3,
              paddingVertical: full ? 10 : 8,
              paddingHorizontal: full ? 10 : 0,
              borderRadius: 12,
              backgroundColor: on ? t.accent + '1F' : pressed ? t.cardAlt : 'transparent',
            })}
          >
            <View>
              <Icon name={on ? x.iconActive : x.icon} size={full ? 22 : 24} color={color} />
              {!full && dot && <View style={{ position: 'absolute', right: -4, top: -2 }}>{dot}</View>}
            </View>
            <Text style={{ flex: full ? 1 : undefined, color, fontSize: full ? 15 : 11, fontWeight: on ? '700' : '500' }}>{x.label}</Text>
            {full && dot}
          </Pressable>
        );
      })}
    </View>
  );
}
