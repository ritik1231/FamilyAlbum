import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { captureError } from '@/lib/sentry';

function parseDob(raw: string): string | null {
  // Accepts DD/MM/YYYY or YYYY-MM-DD
  const ddmmyyyy = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  const isoDate = raw.match(/^\d{4}-\d{2}-\d{2}$/);
  if (isoDate) return raw;
  return null;
}

export default function AddChildScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();

  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length >= 2 && !loading;

  async function handleAdd() {
    if (!session || !groupId) return;
    setError('');

    const dobValue = dob.trim() ? parseDob(dob.trim()) : null;
    if (dob.trim() && !dobValue) {
      setError('Enter date as DD/MM/YYYY or leave it blank.');
      return;
    }

    setLoading(true);
    try {
      const { error: insertError } = await supabase.from('subjects').insert({
        group_id: groupId,
        name: trimmedName,
        date_of_birth: dobValue,
        created_by: session.user.id,
      });
      if (insertError) throw insertError;
      router.back();
    } catch (err) {
      captureError(err as Error);
      setError('Could not add child. Please try again.');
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
        <View className="px-6 pt-4">
          <Pressable onPress={() => router.back()} className="self-start py-2">
            <Text className="text-brand-600 text-base font-medium">← Back</Text>
          </Pressable>
        </View>

        <View className="flex-1 px-6 pt-8">
          <Text className="text-3xl font-bold text-gray-900">Add a child</Text>
          <Text className="mt-2 text-base text-gray-500">
            This lets family members filter the album by child.
          </Text>

          <View className="mt-8 gap-4">
            <View>
              <Text className="text-sm font-medium text-gray-700 mb-1">Name *</Text>
              <View className="border border-gray-200 rounded-xl overflow-hidden">
                <TextInput
                  className="px-4 py-3 text-base text-gray-900"
                  placeholder="e.g. Arjun"
                  placeholderTextColor="#9ca3af"
                  value={name}
                  onChangeText={(t) => {
                    setError('');
                    setName(t);
                  }}
                  maxLength={50}
                  autoFocus
                  returnKeyType="next"
                />
              </View>
            </View>

            <View>
              <Text className="text-sm font-medium text-gray-700 mb-1">Date of Birth (optional)</Text>
              <View className="border border-gray-200 rounded-xl overflow-hidden">
                <TextInput
                  className="px-4 py-3 text-base text-gray-900"
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor="#9ca3af"
                  value={dob}
                  onChangeText={(t) => {
                    setError('');
                    setDob(t);
                  }}
                  keyboardType="numbers-and-punctuation"
                  returnKeyType="done"
                  onSubmitEditing={canSubmit ? handleAdd : undefined}
                />
              </View>
            </View>
          </View>

          {error ? <Text className="mt-3 text-sm text-red-500">{error}</Text> : null}
        </View>

        <View className="px-6 pb-8">
          <Button label="Add Child" onPress={handleAdd} loading={loading} disabled={!canSubmit} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
