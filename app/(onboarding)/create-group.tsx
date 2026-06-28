import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { captureError } from '@/lib/sentry';

export default function CreateGroupScreen() {
  const router = useRouter();
  const { refreshGroup } = useAuth();
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length >= 3 && trimmedName.length <= 50 && !loading;

  async function handleCreate() {
    setError('');
    setLoading(true);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('create-group', {
        body: { name: trimmedName },
      });

      if (fnError) throw fnError;
      if (data?.error) throw new Error(data.error);

      await refreshGroup();
      router.replace('/(tabs)');
    } catch (err) {
      captureError(err as Error);
      setError('Could not create group. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View className="flex-1 px-6 pt-12">
          <Text className="text-3xl font-bold text-gray-900">Create your family group</Text>
          <Text className="mt-2 text-base text-gray-500">
            Give your group a name — everyone you invite will see it.
          </Text>

          <View className="mt-8 border border-gray-200 rounded-xl overflow-hidden">
            <TextInput
              className="px-4 py-3 text-base text-gray-900"
              placeholder="e.g. The Sharma Family"
              placeholderTextColor="#9ca3af"
              value={name}
              onChangeText={(t) => {
                setError('');
                setName(t);
              }}
              maxLength={50}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={canSubmit ? handleCreate : undefined}
            />
          </View>
          <Text className="mt-1 text-xs text-gray-400">{trimmedName.length}/50 · minimum 3 characters</Text>

          {error ? <Text className="mt-3 text-sm text-red-500">{error}</Text> : null}
        </View>

        <View className="px-6 pb-8 gap-3">
          <Button label="Create Group" onPress={handleCreate} loading={loading} disabled={!canSubmit} />
          <Button
            label="Join an existing group instead"
            onPress={() => router.push('/(onboarding)/join-group')}
            variant="ghost"
            disabled={loading}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
