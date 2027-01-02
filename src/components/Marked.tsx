import React from 'react';
import { Text } from 'react-native';
import { marks } from '../search';
import { useTheme } from '../theme';

/** Text with the searched letters marked. Goes inside a Text. */
export function Marked({ text, query = '' }: { text: string; query?: string }) {
  const t = useTheme();
  return (
    <>
      {marks(text, query).map((m, i) =>
        m.on ? (
          <Text key={i} style={{ backgroundColor: t.accent + '42', borderRadius: 4 }}>
            {m.text}
          </Text>
        ) : (
          m.text
        )
      )}
    </>
  );
}
