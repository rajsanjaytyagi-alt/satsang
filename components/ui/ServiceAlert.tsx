import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

interface Props {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  detail?: string;
  /** An action placed on the panel, e.g. a small Button. */
  action?: React.ReactNode;
}

/** A soft amber notice for anything that needs someone's attention. */
export function ServiceAlert({ icon, title, detail, action }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.panel} accessibilityRole="alert">
      <Ionicons name={icon} size={20} color={colors.onAlert} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      {action}
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    panel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: radius.lg,
      backgroundColor: colors.alert,
    },
    title: { fontFamily: fonts.bold, fontSize: 15, color: colors.onAlert },
    detail: { ...type.caption, color: colors.onAlert, opacity: 0.85, marginTop: 1 },
  })
);
