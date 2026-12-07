import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { radius, spacing } from '@/constants/theme';
import { createStyles } from '@/lib/theme';

export function Card({ style, ...rest }: ViewProps) {
  const styles = useStyles();
  return <View style={[styles.card, style]} {...rest} />;
}

const useStyles = createStyles(({ colors, shadow }) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      padding: spacing.lg,
      ...shadow.card,
    },
  })
);
