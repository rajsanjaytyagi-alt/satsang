import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { radius, spacing } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

export const CODE_LENGTH = 6;

interface Props {
  value: string;
  onChange: (code: string) => void;
  /** Called once all digits are entered (typed, pasted or autofilled). */
  onComplete?: (code: string) => void;
  error?: boolean;
  disabled?: boolean;
}

/** One-time code entry: a row of digit boxes over a single hidden input, so
 * iOS can autofill the code from Mail and pasting a whole code works. */
export function CodeInput({ value, onChange, onComplete, error, disabled }: Props) {
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);

  function handleChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    onChange(digits);
    if (digits.length === CODE_LENGTH) onComplete?.(digits);
  }

  const active = Math.min(value.length, CODE_LENGTH - 1);

  return (
    <Pressable onPress={() => inputRef.current?.focus()} accessible={false}>
      <View style={styles.row}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const isActive = focused && i === active && !disabled;
          return (
            <View
              key={i}
              style={[
                styles.box,
                isActive && { borderColor: colors.primary, borderWidth: 2 },
                error && { borderColor: colors.danger },
              ]}>
              <Text style={styles.digit}>{value[i] ?? ''}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!disabled}
        autoFocus
        keyboardType="number-pad"
        keyboardAppearance={scheme}
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        caretHidden
        accessibilityLabel={`${CODE_LENGTH}-digit code`}
        // Covers the boxes so taps and long-press paste land on it; nearly
        // transparent rather than hidden so iOS still offers autofill.
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

const useStyles = createStyles(({ colors }) =>
  StyleSheet.create({
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
    box: {
      flex: 1,
      aspectRatio: 0.85,
      maxHeight: 64,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    digit: { fontSize: 26, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
    hiddenInput: { ...StyleSheet.absoluteFill, opacity: 0.02, color: 'transparent' },
  })
);
