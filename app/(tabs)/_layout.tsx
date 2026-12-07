import { Tabs } from 'expo-router';
import React from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, View, type ColorValue } from 'react-native';

import { HapticTab } from '@/components/HapticTab';
import { useAuth } from '@/lib/AuthContext';
import { usePushNotifications } from '@/lib/push';
import { fonts, LINE_ICON, type Line } from '@/constants/theme';
import { useTheme } from '@/lib/theme';

/** The current tab's icon sits on a soft pill of its area's colour. */
function TabIcon({ line, focused, color }: { line: Line; focused: boolean; color: ColorValue }) {
  const { lines } = useTheme();
  const paint = lines[line];
  const icon = (focused ? LINE_ICON[line].active : LINE_ICON[line].inactive) as React.ComponentProps<typeof Ionicons>['name'];
  return (
    <View
      style={{
        width: 48,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? paint.soft : 'transparent',
      }}>
      <Ionicons name={icon} size={20} color={focused ? paint.color : (color as string)} />
    </View>
  );
}

function tabIcon(line: Line) {
  return function LineTabIcon(props: { color: ColorValue; focused: boolean }) {
    return <TabIcon line={line} {...props} />;
  };
}

export default function TabLayout() {
  const { colors } = useTheme();
  const { isDemo, memberships } = useAuth();
  // In a real community: register this phone for community notifications.
  usePushNotifications(!isDemo && memberships.length > 0);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
        // Mukta's tall line box needs an explicit line height, and the web
        // bar (no safe-area padding) needs room for the pill and the label.
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          ...(Platform.OS === 'web' ? { height: 62, paddingTop: 4, paddingBottom: 6 } : null),
        },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: tabIcon('today') }} />
      <Tabs.Screen name="journal" options={{ title: 'Journal', tabBarIcon: tabIcon('journal') }} />
      <Tabs.Screen name="community" options={{ title: 'Community', tabBarIcon: tabIcon('community') }} />
      <Tabs.Screen name="events" options={{ title: 'Events', tabBarIcon: tabIcon('events') }} />
    </Tabs>
  );
}
