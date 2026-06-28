import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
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

export default function JoinGroupScreen() {
  const router = useRouter();
  const { refreshGroup } = useAuth();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<TextInput>(null);

  const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const canSubmit = cleanCode.length === 8 && !loading;

  async function handleJoin() {
    setError('');
    setLoading(true);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('join-group', {
        body: { invite_code: cleanCode },
      });

      if (fnError) throw fnError;
      if (data?.error) throw new Error(data.error);

      await refreshGroup();
      router.replace('/(tabs)');
    } catch (err) {
      captureError(err as Error);
      const msg = err instanceof Error ? err.message : 'Could not join group. Please try again.';
      setError(msg);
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

        <View className="flex-1 px-6 pt-10">
          <Text className="text-3xl font-bold text-gray-900">Join a family group</Text>
          <Text className="mt-2 text-base text-gray-500">
            Enter the 8-character invite code shared by your family.
          </Text>

          <Pressable
            className="mt-8"
            onPress={() => inputRef.current?.focus()}
          >
            <View className="border border-gray-200 rounded-xl overflow-hidden">
              <TextInput
                ref={inputRef}
                className="px-4 py-4 text-3xl font-bold text-gray-900 tracking-widest text-center"
                placeholder="ABC12345"
                placeholderTextColor="#d1d5db"
                value={cleanCode}
                onChangeText={(t) => {
                  setError('');
                  setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8));
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                autoFocus
                maxLength={8}
                returnKeyType="done"
                onSubmitEditing={canSubmit ? handleJoin : undefined}
              />
            </View>
            <Text className="mt-1 text-xs text-gray-400 text-center">{cleanCode.length}/8 characters</Text>
          </Pressable>

          {error ? <Text className="mt-3 text-sm text-red-500 text-center">{error}</Text> : null}
        </View>

        <View className="px-6 pb-8 gap-3">
          <Button label="Join Group" onPress={handleJoin} loading={loading} disabled={!canSubmit} />
          <Button
            label="Create a new group instead"
            onPress={() => router.back()}
            variant="ghost"
            disabled={loading}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
