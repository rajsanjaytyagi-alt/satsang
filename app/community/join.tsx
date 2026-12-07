import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { createCommunity, joinCommunity } from '@/lib/data/communities';
import { notify } from '@/lib/dialog';
import { successFeedback } from '@/lib/haptics';
import { createStyles } from '@/lib/theme';

export default function JoinCommunityScreen() {
  const styles = useStyles();
  const { isDemo, refreshProfile } = useAuth();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<'join' | 'create' | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  async function run(kind: 'join' | 'create') {
    if (isDemo) {
      notify('This is the demo', 'Sign in with a real account to join or start a community. In the demo you’re already in Shanti Satsang.');
      return;
    }
    const setError = kind === 'join' ? setJoinError : setCreateError;
    setError(null);
    if (kind === 'join' && !code.trim()) return setError('Enter the code your admin shared.');
    if (kind === 'create' && name.trim().length < 3) return setError('Give your community a name.');
    setBusy(kind);
    try {
      if (kind === 'join') await joinCommunity(code);
      else await createCommunity(name);
      await refreshProfile({ background: true });
      successFeedback();
      router.back();
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(/no community|not found/i.test(message) ? 'That code doesn’t match a community. Check it and try again.' : message || 'Something went wrong. Try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text style={styles.heading}>Join with a code</Text>
        <Text style={styles.text}>Ask an admin of your satsang group or mandir for its join code.</Text>
        <TextField
          label="Join code"
          value={code}
          onChangeText={(v) => setCode(v.toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          placeholder="SHANTI7"
          returnKeyType="go"
          onSubmitEditing={() => run('join')}
          error={joinError}
        />
        <Button title="Join" onPress={() => run('join')} loading={busy === 'join'} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.heading}>Start a new community</Text>
        <Text style={styles.text}>You’ll be its admin. You can invite others with the code and make some of them leaders.</Text>
        <TextField
          label="Community name"
          value={name}
          onChangeText={setName}
          maxLength={80}
          placeholder="Sunday Satsang, Parramatta"
          returnKeyType="go"
          onSubmitEditing={() => run('create')}
          error={createError}
        />
        <Button title="Create community" variant="secondary" onPress={() => run('create')} loading={busy === 'create'} />
      </Card>

      <View style={styles.note}>
        <Text style={styles.small}>
          Only people in a community can see who belongs to it. You can leave any time from the Members screen.
        </Text>
      </View>
    </ScrollView>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, gap: spacing.lg, maxWidth: 680, width: '100%', alignSelf: 'center' },
    card: { gap: spacing.md },
    heading: type.heading,
    text: { ...type.body, color: colors.textMuted, lineHeight: 22 },
    note: { paddingHorizontal: spacing.sm },
    small: { ...type.small, textAlign: 'center' },
  })
);
