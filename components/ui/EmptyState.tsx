import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';
import { Button } from './Button';

interface Props {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** A second, quieter choice under the main action. */
  secondaryLabel?: string;
  onSecondary?: () => void;
  busy?: boolean;
}

export function EmptyState({ icon, title, message, actionLabel, onAction, secondaryLabel, onSecondary, busy }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {message && <Text style={styles.message}>{message}</Text>}
      {actionLabel && onAction && (
        <Button title={actionLabel} onPress={onAction} size="sm" icon="add" style={styles.action} loading={busy} />
      )}
      {secondaryLabel && onSecondary && (
        <Button title={secondaryLabel} onPress={onSecondary} size="sm" variant="ghost" disabled={busy} />
      )}
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', paddingHorizontal: spacing.xxxl, paddingVertical: spacing.xxxl * 1.5 },
    iconWrap: {
      width: 60,
      height: 60,
      borderRadius: radius.lg,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    title: { ...type.subheading, textAlign: 'center' },
    message: { ...type.small, textAlign: 'center', marginTop: spacing.xs + 2, lineHeight: 19 },
    action: { marginTop: spacing.xl },
  })
);
