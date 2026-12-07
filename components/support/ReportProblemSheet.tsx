import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { fonts, radius, spacing } from '@/constants/theme';
import { sendFeedback } from '@/lib/data/feedback';
import { notify } from '@/lib/dialog';
import { successFeedback } from '@/lib/haptics';
import { createStyles } from '@/lib/theme';
import { useResetOnChange } from '@/lib/useResetOnChange';

const AREAS = ['Today', 'Journal', 'Community', 'Events', 'Reminders', 'Sign-in', 'Something else'];
const MAX = 2000;

interface Props {
  visible: boolean;
  isDemo: boolean;
  onClose: () => void;
}

/** "Report a problem": goes straight to the team building the app, with the
 * device and app version attached so nobody has to ask. */
export function ReportProblemSheet({ visible, isDemo, onClose }: Props) {
  const styles = useStyles();
  const [area, setArea] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useResetOnChange(visible, () => {
    if (!visible) return;
    setArea(null);
    setMessage('');
    setError(null);
  });

  async function send() {
    if (!message.trim()) return setError('Tell us what happened.');
    setSending(true);
    setError(null);
    try {
      await sendFeedback(message, area ?? 'Not chosen');
      successFeedback();
      onClose();
      notify(
        isDemo ? 'Thanks, that’s how it works' : 'Thanks, we’ve got it',
        isDemo ? 'In the demo nothing is sent. Signed in, this goes straight to us.' : 'We’ll use it to fix the problem, and may email you if we need more detail.'
      );
    } catch {
      setError('Couldn’t send just now. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Report a problem"
      subtitle="Goes straight to the people who build the app"
      footer={<Button title="Send report" icon="send-outline" onPress={send} loading={sending} disabled={!message.trim()} />}>
      <View style={{ gap: spacing.sm }}>
        <Text style={styles.label}>Where did it happen?</Text>
        <View style={styles.chips}>
          {AREAS.map((a) => (
            <Pressable
              key={a}
              onPress={() => setArea(a === area ? null : a)}
              hitSlop={5}
              accessibilityRole="radio"
              aria-checked={a === area}
              style={[styles.chip, a === area && styles.chipActive]}>
              <Text style={[styles.chipText, a === area && styles.chipTextActive]}>{a}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <TextField
        label="What happened?"
        value={message}
        onChangeText={setMessage}
        placeholder="e.g. Fired table 4 but it didn’t show in the kitchen"
        multiline
        maxLength={MAX}
        style={styles.input}
        error={error}
      />
      <Text style={styles.note}>We’ll attach your device type, system version and app version, so you don’t have to. Nothing else.</Text>
    </Sheet>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    label: { ...type.caption, fontWeight: '600', color: colors.text },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
    chipText: { ...type.small, color: colors.text, fontWeight: '500' },
    chipTextActive: { color: colors.primary, fontFamily: fonts.bold },
    input: { minHeight: 110, textAlignVertical: 'top', paddingTop: spacing.md },
    note: type.caption,
  })
);
