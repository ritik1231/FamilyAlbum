import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { captureError } from '@/lib/sentry';

export default function SetupProfileScreen() {
  const { createProfile } = useAuth();
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = name.trim().length >= 2 && !loading;

  async function handleContinue() {
    setError('');
    setLoading(true);
    try {
      await createProfile(name);
      // guard in _layout.tsx redirects to /(tabs) once profile is set
    } catch (err) {
      captureError(err);
      setError('Could not save your name. Please try again.');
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
        <View className="flex-1 px-6 pt-16">
          <View className="w-16 h-16 rounded-2xl bg-brand-100 items-center justify-center mb-8">
            <Text className="text-3xl">👤</Text>
          </View>

          <Text className="text-2xl font-bold text-gray-900">What's your name?</Text>
          <Text className="mt-2 text-sm text-gray-500">
            This is how you'll appear to your family
          </Text>

          <TextInput
            className="mt-8 border border-gray-200 rounded-xl px-4 py-3 text-base text-gray-900"
            placeholder="Your name"
            placeholderTextColor="#9ca3af"
            value={name}
            onChangeText={(text) => {
              setError('');
              setName(text);
            }}
            autoFocus
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={canSubmit ? handleContinue : undefined}
          />

          {error ? (
            <Text className="mt-3 text-sm text-red-500">{error}</Text>
          ) : null}
        </View>

        <View className="px-6 pb-8">
          <Button
            label="Continue"
            onPress={handleContinue}
            loading={loading}
            disabled={!canSubmit}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
