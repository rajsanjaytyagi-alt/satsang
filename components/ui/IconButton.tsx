import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { radius } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

interface Props {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
  size?: number;
  disabled?: boolean;
}

export function IconButton({ icon, onPress, accessibilityLabel, color, size = 22, disabled }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const iconColor = color ?? colors.textMuted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      onPress={onPress}
      disabled={disabled}
      aria-disabled={disabled}
      style={({ pressed }) => [styles.base, pressed && styles.pressed, disabled && { opacity: 0.35 }]}>
      <Ionicons name={icon} size={size} color={iconColor} />
    </Pressable>
  );
}

const useStyles = createStyles(({ colors }) =>
  StyleSheet.create({
    base: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    pressed: { backgroundColor: colors.surfaceMuted },
  })
);
