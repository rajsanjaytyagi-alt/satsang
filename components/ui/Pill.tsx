import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, type Tone } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const styles = useStyles();
  const { toneColors } = useTheme();
  const c = toneColors[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

const useStyles = createStyles(() =>
  StyleSheet.create({
    pill: {
      alignSelf: 'flex-start',
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: radius.pill,
    },
    text: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.2 },
  })
);
