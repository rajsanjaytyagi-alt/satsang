import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { deleteMyAccount } from '@/lib/data/account';
import { confirm, showError } from '@/lib/dialog';
import { createStyles } from '@/lib/theme';
import { useResetOnChange } from '@/lib/useResetOnChange';

const CONFIRM_WORD = 'DELETE';

/** Permanently deletes the account. An admin of any community types DELETE,
 * because a community left with no admin is deleted with them. */
export function DeleteAccountSheet({
  visible,
  adminOf,
  isDemo,
  onClose,
  onDeleted,
}: {
  visible: boolean;
  /** Names of communities the person is an admin of. */
  adminOf: string[];
  isDemo: boolean;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const styles = useStyles();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  useResetOnChange(visible, () => setTyped(''));

  const isAdmin = adminOf.length > 0;
  const matches = !isAdmin || typed.trim().toUpperCase() === CONFIRM_WORD;

  async function run() {
    const ok = await confirm({
      title: 'Delete your account?',
      message: 'Your journal, prayer requests and memberships are deleted straight away. This can’t be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteMyAccount(adminOf);
      onClose();
      onDeleted();
    } catch (e) {
      showError(e, 'Couldn’t delete your account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Delete account"
      footer={<Button title="Delete my account" variant="danger" onPress={run} loading={busy} disabled={!matches} />}>
      {isDemo && <Text style={styles.sheetText}>This is the demo, so nothing is deleted; you’ll just leave the demo.</Text>}
      <Text style={styles.sheetText}>
        Your login, profile, private journal, prayer requests and community memberships will be deleted straight away.
      </Text>
      {isAdmin && (
        <>
          <Text style={styles.sheetText}>
            You’re an admin of <Text style={{ fontWeight: '700' }}>{adminOf.join(', ')}</Text>. If no other admin is left, the
            community and everything in it (events, notices and requests) is deleted too. To keep it going, make someone else an
            admin first.
          </Text>
          <TextField
            label={`Type ${CONFIRM_WORD} to confirm`}
            value={typed}
            onChangeText={setTyped}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder={CONFIRM_WORD}
          />
        </>
      )}
    </Sheet>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    sheetText: { ...type.body, color: colors.text, lineHeight: 22 },
  })
);
