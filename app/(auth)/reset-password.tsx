import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { AuthShell, useAuthStyles } from '@/components/auth/AuthShell';
import { CODE_LENGTH, CodeInput } from '@/components/auth/CodeInput';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { spacing } from '@/constants/theme';
import { PASSWORD_HINT, passwordProblem } from '@/lib/passwordRules';
import { supabase } from '@/lib/supabase';
import { useCooldown } from '@/lib/useCooldown';

const RESEND_SECONDS = 60;

/** Forgotten password: email a code, then enter it with a new password. */
export default function ResetPassword() {
  const authStyles = useAuthStyles();
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cooldown = useCooldown(RESEND_SECONDS);

  async function sendCode() {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter the email you signed up with.');
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (error) return setError(error.message);
    cooldown.start();
    setStep('code');
  }

  async function reset() {
    setError(null);
    if (code.length !== CODE_LENGTH) return setError(`Enter the ${CODE_LENGTH}-digit code from the email.`);
    // Check the new password first, so a valid code is never spent on one
    // the server would reject.
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    setBusy(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'recovery' });
    if (verifyError) {
      setBusy(false);
      setCode('');
      return setError(
        /expired/i.test(verifyError.message)
          ? 'That code has expired. Send a new one.'
          : "That code didn't match. Check the latest email and try again."
      );
    }
    // The code signed us in; set the new password. The auth layout then
    // moves on to the app.
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) setError(updateError.message);
  }

  if (step === 'email') {
    return (
      <AuthShell title="Reset your password" subtitle="We'll email you a code to choose a new one.">
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={sendCode}
          placeholder="you@example.com"
        />
        {error ? <Text style={authStyles.formError}>{error}</Text> : null}
        <Button title="Send code" onPress={sendCode} loading={busy} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle={`Enter the ${CODE_LENGTH}-digit code we sent to ${email.trim()}, then your new password.`}
      footer={
        <View style={{ gap: spacing.md }}>
          <Button
            title={cooldown.remaining ? `Resend code in ${cooldown.remaining}s` : 'Resend code'}
            variant="secondary"
            onPress={sendCode}
            disabled={cooldown.remaining > 0 || busy}
          />
        </View>
      }>
      <CodeInput value={code} onChange={setCode} error={!!error && code.length === 0} disabled={busy} />
      <TextField
        label="New password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={reset}
        hint={PASSWORD_HINT}
      />
      {error ? <Text style={authStyles.formError}>{error}</Text> : null}
      <Button title="Save new password" onPress={reset} loading={busy} />
    </AuthShell>
  );
}
