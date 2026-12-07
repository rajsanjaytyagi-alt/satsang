import { useRef, useState } from 'react';
import { Link, useRouter } from 'expo-router';
import { StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { Checkbox } from '@/components/ui/Checkbox';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { APP_NAME } from '@/constants/app';
import { MINIMUM_AGE, POLICIES_UPDATED, SELF_CONSENT_AGE } from '@/constants/business';
import { spacing } from '@/constants/theme';
import { AuthShell, useAuthStyles } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { PASSWORD_HINT, passwordProblem } from '@/lib/passwordRules';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { createStyles } from '@/lib/theme';

type AgeBand = 'adult' | 'teen';

export default function SignUp() {
  const router = useRouter();
  const authStyles = useAuthStyles();
  const styles = useStyles();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState<AgeBand | null>(null);
  const [parentAgreed, setParentAgreed] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [faithConsent, setFaithConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  async function handleSignUp() {
    setError(null);
    if (!name.trim()) return setError('Enter your name.');
    if (!email.trim()) return setError('Enter your email.');
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (!age) return setError('Choose your age group.');
    if (age === 'teen' && !parentAgreed) return setError('A parent or guardian needs to agree before you can join.');
    if (!agreed) return setError('Agree to the terms and privacy policy to continue.');
    if (!faithConsent) return setError(`${APP_NAME} needs your consent to hold information about your faith.`);
    setLoading(true);
    const now = new Date().toISOString();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // Record what was agreed to, and when, alongside the account.
      options: {
        data: {
          name: name.trim(),
          age_band: age === 'adult' ? `${SELF_CONSENT_AGE}+` : `${MINIMUM_AGE}-${SELF_CONSENT_AGE - 1}`,
          parent_consent_at: age === 'teen' ? now : null,
          accepted_terms_at: now,
          sensitive_info_consent_at: now,
          accepted_policies_version: POLICIES_UPDATED,
        },
      },
    });
    setLoading(false);
    if (error) return setError(error.message);
    if (!data.session) {
      // Email confirmation is on: we've been sent a code to enter.
      router.push({ pathname: '/verify-email', params: { email: email.trim() } });
    }
    // Otherwise signed in: the root layout moves into the app.
  }

  return (
    <AuthShell title="Create your account" subtitle="Your journal stays private. You choose which communities to join.">
      <TextField
        label="Your name"
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        placeholder="Asha Kumar"
        hint="Shown to people in communities you join."
      />
      <TextField
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        placeholder="you@example.com"
      />
      <TextField
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        hint={PASSWORD_HINT}
      />
      <View style={styles.group}>
        <Text style={styles.label}>Your age</Text>
        <SegmentedControl<AgeBand>
          options={[
            { value: 'adult', label: `${SELF_CONSENT_AGE} or older` },
            { value: 'teen', label: `${MINIMUM_AGE} to ${SELF_CONSENT_AGE - 1}` },
          ]}
          value={age ?? ('' as AgeBand)}
          onChange={setAge}
        />
        <Text style={styles.hint}>You need to be {MINIMUM_AGE} or older to use {APP_NAME}.</Text>
      </View>
      {age === 'teen' && (
        <Checkbox
          checked={parentAgreed}
          onChange={setParentAgreed}
          accessibilityLabel={`My parent or guardian has read the privacy policy and agrees to me using ${APP_NAME}`}>
          <Text style={authStyles.consent}>
            My parent or guardian has read the{' '}
            <Link href="/legal/privacy" style={authStyles.inlineLink}>
              Privacy policy
            </Link>{' '}
            and agrees to me using {APP_NAME}.
          </Text>
        </Checkbox>
      )}
      <Checkbox
        checked={agreed}
        onChange={setAgreed}
        accessibilityLabel="I agree to the Terms of service and Privacy policy">
        <Text style={authStyles.consent}>
          I agree to the{' '}
          <Link href="/legal/terms" style={authStyles.inlineLink}>
            Terms of service
          </Link>{' '}
          and{' '}
          <Link href="/legal/privacy" style={authStyles.inlineLink}>
            Privacy policy
          </Link>
          .
        </Text>
      </Checkbox>
      <Checkbox
        checked={faithConsent}
        onChange={setFaithConsent}
        accessibilityLabel={`I consent to ${APP_NAME} holding information about my faith and the communities I join`}>
        <Text style={authStyles.consent}>
          I consent to {APP_NAME} holding information about my faith, such as communities I join and prayer requests I
          post. It’s used only to run the app, kept private, and never sold or shared.
        </Text>
      </Checkbox>
      {error ? <Text style={authStyles.formError}>{error}</Text> : null}
      <Button title="Continue" onPress={handleSignUp} loading={loading} disabled={!isSupabaseConfigured} />
    </AuthShell>
  );
}

// Matches TextField's label and hint.
const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    group: { gap: spacing.sm },
    label: { ...type.caption, fontWeight: '600', color: colors.text },
    hint: { ...type.caption, color: colors.textMuted },
  })
);
