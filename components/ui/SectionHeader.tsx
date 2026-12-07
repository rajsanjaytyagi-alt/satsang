import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { spacing } from '@/constants/theme';
import { createStyles } from '@/lib/theme';

export function SectionHeader({ title, meta }: { title: string; meta?: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingTop: spacing.xl,
      paddingBottom: spacing.sm,
      backgroundColor: colors.background,
    },
    title: { ...type.overline, flex: 1 },
    meta: { ...type.caption, fontVariant: ['tabular-nums'] },
  })
);
