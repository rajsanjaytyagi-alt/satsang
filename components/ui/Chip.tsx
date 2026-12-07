import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { fonts, radius, spacing } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** 'checkbox' for multi-select groups, 'radio' for pick-one rows. */
  role?: 'checkbox' | 'radio';
}

/** A small selectable option, used in rows that wrap. */
export function Chip({ label, selected, onPress, role = 'checkbox' }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      aria-checked={selected}
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && { opacity: 0.75 }]}>
      {selected && role === 'checkbox' && <Ionicons name="checkmark" size={14} color={colors.primary} />}
      <Text style={[styles.text, selected && styles.textSelected]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createStyles(({ colors }) =>
  StyleSheet.create({
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 40,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    text: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
    textSelected: { color: colors.primary },
  })
);
