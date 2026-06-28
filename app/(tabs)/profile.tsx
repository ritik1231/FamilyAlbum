import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { captureError } from '@/lib/sentry';
import { Avatar } from '@/components/ui/Avatar';

export default function ProfileScreen() {
  const { profile, session, signOut, refreshProfile } = useAuth();

  // Notification prefs
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [togglingNotifs, setTogglingNotifs] = useState(false);

  // Edit name
  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState('');
  const [savingName, setSavingName] = useState(false);

  // Sign out
  const [signingOut, setSigningOut] = useState(false);

  const fetchPreferences = useCallback(async () => {
    if (!session?.user.id) return;
    try {
      const { data } = await supabase
        .from('group_members')
        .select('notifications_enabled')
        .eq('user_id', session.user.id)
        .limit(1)
        .maybeSingle();
      if (data) setNotificationsEnabled(data.notifications_enabled);
    } catch (err) {
      captureError(err as Error);
    } finally {
      setLoadingPrefs(false);
    }
  }, [session?.user.id]);

  useEffect(() => {
    fetchPreferences();
  }, [fetchPreferences]);

  async function handleToggleNotifications(value: boolean) {
    if (!session?.user.id || togglingNotifs) return;
    setTogglingNotifs(true);
    setNotificationsEnabled(value);
    try {
      const { error } = await supabase
        .from('group_members')
        .update({ notifications_enabled: value })
        .eq('user_id', session.user.id);
      if (error) throw error;
    } catch (err) {
      captureError(err as Error);
      setNotificationsEnabled(!value);
      Alert.alert('Error', 'Could not update notification preference. Please try again.');
    } finally {
      setTogglingNotifs(false);
    }
  }

  function startEditName() {
    setNewName(profile?.display_name ?? '');
    setEditingName(true);
  }

  async function handleSaveName() {
    const trimmed = newName.trim();
    if (!trimmed || trimmed === profile?.display_name) {
      setEditingName(false);
      return;
    }
    if (trimmed.length < 2) {
      Alert.alert('Name too short', 'Please enter at least 2 characters.');
      return;
    }
    setSavingName(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({ display_name: trimmed, updated_at: new Date().toISOString() })
        .eq('id', session!.user.id);
      if (error) throw error;
      await refreshProfile();
      setEditingName(false);
    } catch (err) {
      captureError(err as Error);
      Alert.alert('Error', 'Could not update name. Please try again.');
    } finally {
      setSavingName(false);
    }
  }

  async function handleSignOut() {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          try {
            await signOut();
          } catch (err) {
            captureError(err as Error);
            Alert.alert('Error', 'Could not sign out. Please try again.');
            setSigningOut(false);
          }
        },
      },
    ]);
  }

  if (!profile) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center">
        <ActivityIndicator size="large" color="#0284c7" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <ScrollView contentContainerClassName="pb-12" keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View className="px-6 pt-6 pb-4 bg-white border-b border-gray-100">
          <Text className="text-xl font-bold text-gray-900">Profile</Text>
        </View>

        {/* User card */}
        <View className="mx-4 mt-4 bg-white rounded-2xl px-5 py-5 shadow-sm">
          <View className="flex-row items-center gap-4">
            <Avatar name={profile.display_name} uri={profile.avatar_url} size="lg" />

            {editingName ? (
              <View className="flex-1 gap-2">
                <TextInput
                  className="border border-gray-200 rounded-xl px-3 py-2.5 text-base text-gray-900"
                  value={newName}
                  onChangeText={setNewName}
                  autoFocus
                  maxLength={50}
                  returnKeyType="done"
                  onSubmitEditing={handleSaveName}
                />
                <View className="flex-row gap-3">
                  <TouchableOpacity
                    onPress={handleSaveName}
                    disabled={savingName}
                    className="flex-row items-center gap-1.5"
                  >
                    {savingName ? (
                      <ActivityIndicator size="small" color="#0284c7" />
                    ) : (
                      <Text className="text-sky-600 font-semibold text-sm">Save</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setEditingName(false)} disabled={savingName}>
                    <Text className="text-gray-400 text-sm">Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                <View className="flex-1">
                  <Text className="text-lg font-semibold text-gray-900">{profile.display_name}</Text>
                  <Text className="text-sm text-gray-500 mt-0.5">{profile.phone_number}</Text>
                </View>
                <TouchableOpacity onPress={startEditName} hitSlop={8}>
                  <Text className="text-sky-600 text-sm font-medium">Edit</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {/* Notification preferences */}
        <View className="mx-4 mt-4 bg-white rounded-2xl overflow-hidden shadow-sm">
          <Text className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Notifications
          </Text>

          <View className="flex-row items-center px-5 py-4 border-t border-gray-50">
            <View className="flex-1">
              <Text className="text-base text-gray-900">New photo alerts</Text>
              <Text className="text-xs text-gray-400 mt-0.5">
                Get notified when a family member uploads a photo
              </Text>
            </View>
            {loadingPrefs ? (
              <ActivityIndicator size="small" color="#0284c7" />
            ) : (
              <Switch
                value={notificationsEnabled}
                onValueChange={handleToggleNotifications}
                disabled={togglingNotifs}
                trackColor={{ false: '#e5e7eb', true: '#0284c7' }}
                thumbColor="white"
              />
            )}
          </View>
        </View>

        {/* Account */}
        <View className="mx-4 mt-4 bg-white rounded-2xl overflow-hidden shadow-sm">
          <Text className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Account
          </Text>

          <TouchableOpacity
            onPress={handleSignOut}
            disabled={signingOut}
            className="flex-row items-center px-5 py-4 border-t border-gray-50"
          >
            {signingOut ? (
              <ActivityIndicator size="small" color="#ef4444" />
            ) : (
              <Text className="text-base text-red-500 font-medium">Sign out</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text className="text-center text-xs text-gray-300 mt-8">FamilyAlbum v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
