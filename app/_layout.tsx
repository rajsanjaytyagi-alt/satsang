import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import { Mukta_500Medium, Mukta_600SemiBold, Mukta_700Bold, useFonts } from '@expo-google-fonts/mukta';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { useTranslation } from '@/lib/i18n';

import { WebFocusRing } from '@/components/WebFocusRing';
import { AppThemeProvider, createStyles, useTheme } from '@/lib/theme';
import { AuthProvider, useAuth } from '@/lib/AuthContext';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { isSignedIn, loading, profileLoading } = useAuth();
  const { colors } = useTheme();
  // Wait for the heading font; on failure carry on with the system font.
  const [fontsLoaded, fontError] = useFonts({ Mukta_500Medium, Mukta_600SemiBold, Mukta_700Bold });
  const fontsReady = fontsLoaded || !!fontError;

  // Keep the splash screen up until we know where to send the user, so a
  // signed-in user never sees a flash of the sign-in screen on launch. After
  // that first decision, later auth changes navigate without unmounting.
  const { t } = useTranslation();
  const [booted, setBooted] = useState(false);
  if (!booted && fontsReady && !loading && !(isSignedIn && profileLoading)) setBooted(true);

  useEffect(() => {
    if (booted) SplashScreen.hideAsync();
  }, [booted]);

  if (!booted) return null;

  const inApp = isSignedIn;
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerBackTitle: 'Back',
      }}>
      <Stack.Protected guard={inApp}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="journal/[id]" options={{ title: 'Journal entry' }} />
        <Stack.Screen name="org/join" options={{ title: t('join.screenTitle') }} />
        <Stack.Screen name="org/members" options={{ title: t('members.screenTitle') }} />
        <Stack.Screen name="org/groups" options={{ title: t('groups.screenTitle') }} />
        <Stack.Screen name="org/settings" options={{ title: t('orgSettings.screenTitle') }} />
        <Stack.Screen name="events/[id]" options={{ title: t('events.screenTitle') }} />
        <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
        <Stack.Screen name="settings/profile" options={{ title: 'Profile' }} />
        <Stack.Screen name="settings/notifications" options={{ title: 'Notifications' }} />
        <Stack.Screen name="settings/theme" options={{ title: 'Theme' }} />
        <Stack.Screen name="settings/contact" options={{ title: 'Contact us' }} />
        <Stack.Screen name="settings/guide/[page]" options={{ title: '' }} />
      </Stack.Protected>
      <Stack.Protected guard={!inApp}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
      {/* Readable signed in or out (sign-up links to them). */}
      <Stack.Screen name="legal/[doc]" options={{ title: '' }} />
      <Stack.Screen name="licenses" options={{ title: 'Open-source licences' }} />
      <Stack.Screen name="+not-found" options={{ title: 'Not found' }} />
    </Stack>
  );
}

function AppShell() {
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const navTheme = useMemo(() => {
    const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [theme.scheme, colors]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <WebFocusRing />
      {/* On web, frame the app at phone/tablet width rather than stretching it. */}
      <View style={styles.frame}>
        <AuthProvider>
          <ThemeProvider value={navTheme}>
            <RootStack />
            <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
          </ThemeProvider>
        </AuthProvider>
      </View>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <AppShell />
    </AppThemeProvider>
  );
}

const useStyles = createStyles(({ colors }) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Platform.OS === 'web' ? colors.backdrop : colors.background },
    frame: {
      flex: 1,
      width: '100%',
      maxWidth: Platform.OS === 'web' ? 520 : undefined,
      alignSelf: 'center',
      backgroundColor: colors.background,
      overflow: 'hidden',
    },
  })
);
