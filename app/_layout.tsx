import '../global.css';

import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { isRunningInExpoGo } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PostHogProvider } from 'posthog-react-native';
import { initSentry } from '@/lib/sentry';
import { posthog } from '@/lib/analytics';
import { registerForPushNotificationsAsync, setupNotificationHandler } from '@/lib/notifications';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { ErrorBoundary } from '@/components/ErrorBoundary';

initSentry();

function RootLayoutNav() {
  const { session, profile, loading, hasGroup } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  // Auth-based routing
  useEffect(() => {
    if (loading) return;

    const segs = segments as string[];
    const inAuth = segs[0] === '(auth)';
    const inOnboarding = segs[0] === '(onboarding)';
    const onSetupProfile = inAuth && segs[1] === 'setup-profile';

    if (!session) {
      if (!inAuth) router.replace('/(auth)/welcome');
    } else if (!profile) {
      if (!onSetupProfile) router.replace('/(auth)/setup-profile');
    } else if (hasGroup === null) {
      // Group membership still being determined — wait
    } else if (!hasGroup) {
      if (!inOnboarding) router.replace('/(onboarding)/create-group');
    } else {
      // Authenticated with profile and group
      if (inAuth || inOnboarding) router.replace('/(tabs)');
    }
  }, [session, profile, loading, hasGroup, segments]);

  // Register push token once the user has a profile
  useEffect(() => {
    if (profile?.id) {
      registerForPushNotificationsAsync(profile.id);
    }
  }, [profile?.id]);

  useEffect(() => {
    setupNotificationHandler();
  }, []);

  // Handle notification taps while app is running
  useEffect(() => {
    if (isRunningInExpoGo()) return;
    let cleanup: (() => void) | undefined;
    import('expo-notifications').then((Notifications) => {
      const sub = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as {
          photoId?: string;
          groupId?: string;
        };
        if (data?.photoId && data?.groupId) {
          router.push({
            pathname: '/photo/[id]',
            params: { id: data.photoId, groupId: data.groupId, initialIndex: '0' },
          });
        }
      });
      cleanup = () => sub.remove();
    }).catch(() => {});
    return () => cleanup?.();
  }, [router]);

  // Handle cold-start notification tap (app was killed when notification arrived)
  useEffect(() => {
    if (isRunningInExpoGo()) return;
    import('expo-notifications').then((Notifications) => {
      Notifications.getLastNotificationResponseAsync().then((response) => {
        if (!response) return;
        const data = response.notification.request.content.data as {
          photoId?: string;
          groupId?: string;
        };
        if (data?.photoId && data?.groupId) {
          router.push({
            pathname: '/photo/[id]',
            params: { id: data.photoId, groupId: data.groupId, initialIndex: '0' },
          });
        }
      }).catch(() => {});
    }).catch(() => {});
  }, []);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  const inner = (
    <SafeAreaProvider>
      <RootLayoutNav />
    </SafeAreaProvider>
  );

  return (
    <ErrorBoundary>
      <AuthProvider>
        {posthog ? (
          <PostHogProvider client={posthog}>{inner}</PostHogProvider>
        ) : (
          inner
        )}
      </AuthProvider>
    </ErrorBoundary>
  );
}
