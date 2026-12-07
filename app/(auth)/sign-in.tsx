import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, View, type TextInputInstance } from 'react-native';
import { AuthShell, useAuthStyles } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { APP_NAME } from '@/constants/app';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export default function SignIn() {
  const authStyles = useAuthStyles();
  const { colors } = useTheme();
  const { enterDemo } = useAuth();
  const router = useRouter();
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  async function handleSignIn() {
    setError(null);
    setUnconfirmed(false);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    // On success the root layout moves into the app.
    if (!error) return;
    if (/not confirmed/i.test(error.message)) {
      setUnconfirmed(true);
      setError('Confirm your email to finish signing up. We can send you a new code.');
    } else if (/invalid login credentials/i.test(error.message)) {
      setError('That email and password don\u2019t match.');
    } else {
      setError(error.message);
    }
  }

  return (
    <AuthShell
      showMark
      title={APP_NAME}
      subtitle="A daily verse, a private journal, and your community, in one calm place."
      footer={
        <>
          <View style={authStyles.divider}>
            <View style={authStyles.dividerLine} />
            <Text style={authStyles.dividerText}>or</Text>
            <View style={authStyles.dividerLine} />
          </View>
          <Button
            title="Explore the demo"
            icon="arrow-forward"
            variant="secondary"
            onPress={enterDemo}
          />
          <View style={authStyles.linkRow}>
            <Text style={authStyles.linkMuted}>New to {APP_NAME}?</Text>
            <Link href="/(auth)/sign-up" asChild>
              <Pressable accessibilityRole="link" hitSlop={14}>
                <Text style={authStyles.link}>Create an account</Text>
              </Pressable>
            </Link>
          </View>
          <View style={authStyles.legalRow}>
            <Link href="/legal/privacy" style={authStyles.legalLink} accessibilityRole="link">
              Privacy
            </Link>
            <Link href="/legal/terms" style={authStyles.legalLink} accessibilityRole="link">
              Terms
            </Link>
            <Link href="/legal/cookies" style={authStyles.legalLink} accessibilityRole="link">
              Cookies
            </Link>
          </View>
        </>
      }>
      {!isSupabaseConfigured && (
        <View style={authStyles.notice}>
          <Ionicons name="information-circle" size={18} color={colors.onAlert} />
          <Text style={authStyles.noticeText}>
            No backend connected yet. Add your Supabase keys to .env to sign in, or explore the
            demo below.
          </Text>
        </View>
      )}
      <TextField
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
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleSignIn}
        placeholder="Your password"
      />
      {error ? <Text style={authStyles.formError}>{error}</Text> : null}
      {unconfirmed && (
        <Button
          title="Send me a code"
          variant="secondary"
          onPress={() => router.push({ pathname: '/verify-email', params: { email: email.trim(), resend: '1' } })}
        />
      )}
      <Button title="Sign in" onPress={handleSignIn} loading={loading} disabled={!isSupabaseConfigured} />
      <Pressable
        accessibilityRole="link"
        hitSlop={14}
        style={{ alignSelf: 'center' }}
        onPress={() => router.push({ pathname: '/reset-password', params: { email: email.trim() } })}>
        <Text style={authStyles.link}>Forgot password?</Text>
      </Pressable>
    </AuthShell>
  );
}
