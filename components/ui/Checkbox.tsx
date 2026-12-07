import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { spacing } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** What the box means, read by screen readers (the visible label can hold links). */
  accessibilityLabel: string;
  children: React.ReactNode;
}

/** Never pre-ticked by callers: consent has to be an active choice. */
export function Checkbox({ checked, onChange, accessibilityLabel, children }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onChange(!checked)}
        hitSlop={10}
        accessibilityRole="checkbox"
        aria-checked={checked}
        accessibilityLabel={accessibilityLabel}
        style={[styles.box, checked && styles.boxOn]}>
        {checked && <Ionicons name="checkmark" size={16} color={colors.textOnPrimary} />}
      </Pressable>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    box: {
      width: 24,
      height: 24,
      borderRadius: 7,
      borderWidth: 2,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  })
);
