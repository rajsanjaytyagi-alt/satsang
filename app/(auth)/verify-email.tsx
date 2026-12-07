import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { AuthShell, useAuthStyles } from '@/components/auth/AuthShell';
import { CODE_LENGTH, CodeInput } from '@/components/auth/CodeInput';
import { Button } from '@/components/ui/Button';
import { spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { useCooldown } from '@/lib/useCooldown';

/** Matches auth.email.max_frequency in supabase/config.toml. */
const RESEND_SECONDS = 60;

export default function VerifyEmail() {
  const authStyles = useAuthStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const { email = '', resend } = useLocalSearchParams<{ email?: string; resend?: string }>();
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const cooldown = useCooldown(RESEND_SECONDS);

  // Arriving from sign-up, a code was just sent: start the resend timer.
  // Arriving from sign-in with an unconfirmed account, send a fresh one.
  useEffect(() => {
    if (resend === '1') sendCode();
    else cooldown.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function verify(token: string) {
    if (verifying) return;
    setError(null);
    setVerifying(true);
    const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    setVerifying(false);
    if (error) {
      setCode('');
      setError(
        /expired/i.test(error.message)
          ? 'That code has expired. Send a new one below.'
          : "That code didn't match. Check the latest email and try again."
      );
    }
    // On success the root layout moves into the app.
  }

  async function sendCode() {
    setError(null);
    setNotice(null);
    cooldown.start();
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    if (error) setError(error.message);
    else setNotice(`New code sent to ${email}.`);
  }

  return (
    <AuthShell
      title="Check your email"
      subtitle={`Enter the ${CODE_LENGTH}-digit code we sent to ${email || 'your email'}.`}
      footer={
        <View style={{ gap: spacing.md }}>
          <Button
            title={cooldown.remaining ? `Resend code in ${cooldown.remaining}s` : 'Resend code'}
            variant="secondary"
            onPress={sendCode}
            disabled={cooldown.remaining > 0}
          />
          <View style={authStyles.linkRow}>
            <Text style={authStyles.linkMuted}>Wrong email?</Text>
            <Pressable accessibilityRole="link" hitSlop={14} onPress={() => router.back()}>
              <Text style={authStyles.link}>Go back</Text>
            </Pressable>
          </View>
        </View>
      }>
      <CodeInput value={code} onChange={setCode} onComplete={verify} error={!!error} disabled={verifying} />
      {verifying && <ActivityIndicator color={colors.primary} />}
      {error ? <Text style={authStyles.formError}>{error}</Text> : null}
      {notice && !error ? <Text style={authStyles.noticeText}>{notice}</Text> : null}
      <Text style={authStyles.linkMuted}>
        Can&apos;t find it? Check your spam folder. Codes expire after 10 minutes.
      </Text>
      <Text style={authStyles.linkMuted}>
        Email has a link instead of a code? Tap it to confirm, then come back and sign in.
      </Text>
    </AuthShell>
  );
}
