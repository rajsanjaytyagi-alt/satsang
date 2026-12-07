import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { fonts, radius, spacing } from '@/constants/theme';
import type { Palette } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'sm';

interface Props {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
}

const variants = (colors: Palette): Record<Variant, { bg: string; bgPressed: string; fg: string; border?: string }> => ({
  primary: { bg: colors.primary, bgPressed: colors.primaryPressed, fg: colors.textOnPrimary },
  secondary: {
    bg: colors.surface,
    bgPressed: colors.surfaceMuted,
    fg: colors.text,
    border: colors.borderStrong,
  },
  ghost: { bg: 'transparent', bgPressed: colors.surfaceMuted, fg: colors.text },
  danger: { bg: 'transparent', bgPressed: colors.dangerSoft, fg: colors.danger, border: colors.danger },
});

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading,
  disabled,
  fullWidth,
  style,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const v = variants(colors)[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      aria-disabled={!!isDisabled}
      aria-busy={!!loading}
      onPress={onPress}
      disabled={isDisabled}
      // Small buttons draw at 38pt; the hit area extends to 50pt.
      hitSlop={size === 'sm' ? 6 : undefined}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        {
          backgroundColor: pressed ? v.bgPressed : v.bg,
          borderColor: v.border ?? 'transparent',
          opacity: isDisabled && !loading ? 0.45 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.content}>
          {icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={v.fg} />}
          <Text style={[styles.text, size === 'sm' && styles.textSm, { color: v.fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const useStyles = createStyles(() =>
  StyleSheet.create({
    base: {
      borderRadius: radius.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    md: { minHeight: 50, paddingHorizontal: spacing.xl },
    sm: { minHeight: 38, paddingHorizontal: spacing.md, borderRadius: radius.sm },
    fullWidth: { alignSelf: 'stretch' },
    content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    text: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 0.1 },
    textSm: { fontSize: 14 },
  })
);
