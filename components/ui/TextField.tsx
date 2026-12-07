import React, { forwardRef, useState } from 'react';
import { IconButton } from './IconButton';
import { StyleSheet, Text, TextInput, View, type TextInputProps, type TextInputInstance } from 'react-native';
import { radius, spacing } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

interface Props extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string | null;
}

export const TextField = forwardRef<TextInputInstance, Props>(function TextField(
  { label, hint, error, style, onFocus, onBlur, secureTextEntry, ...rest },
  ref
) {
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const [focused, setFocused] = useState(false);
  // Password fields get a show/hide toggle.
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={styles.wrap}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View>
        <TextInput
          ref={ref}
          secureTextEntry={secureTextEntry && !revealed}
          placeholderTextColor={colors.textMuted}
          keyboardAppearance={scheme}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            focused && styles.inputFocused,
            !!error && styles.inputError,
            rest.editable === false && styles.inputDisabled,
            secureTextEntry && styles.inputWithToggle,
            style,
          ]}
          {...rest}
        />
        {secureTextEntry && (
          <View style={styles.toggle}>
            <IconButton
              icon={revealed ? 'eye-off-outline' : 'eye-outline'}
              accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
              onPress={() => setRevealed((r) => !r)}
              size={20}
            />
          </View>
        )}
      </View>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    wrap: { gap: spacing.xs + 2 },
    label: { ...type.caption, fontWeight: '600', color: colors.text },
    inputWithToggle: { paddingRight: 48 },
    toggle: { position: 'absolute', right: spacing.xs, top: 0, bottom: 0, justifyContent: 'center' },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md + 2,
      fontSize: 16,
      color: colors.text,
      backgroundColor: colors.surface,
    },
    inputFocused: { borderColor: colors.primary },
    inputError: { borderColor: colors.danger },
    inputDisabled: { backgroundColor: colors.surfaceMuted, color: colors.textMuted },
    hint: { ...type.caption, color: colors.textMuted },
    error: { ...type.caption, color: colors.danger },
  })
);
