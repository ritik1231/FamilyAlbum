import { useState } from 'react';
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
import { captureError } from '@/lib/sentry';

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export default function PhoneScreen() {
  const router = useRouter();
  const { sendOTP } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = isValidEmail(email) && !loading;

  async function handleSend() {
    setError('');
    setLoading(true);
    try {
      await sendOTP(email.trim().toLowerCase());
      router.push({ pathname: '/(auth)/otp', params: { email: email.trim().toLowerCase() } });
    } catch (err) {
      captureError(err);
      setError('Could not send code. Check your email and try again.');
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
          <Text className="text-2xl font-bold text-gray-900">Enter your email</Text>
          <Text className="mt-2 text-sm text-gray-500">
            We'll send a one-time verification code
          </Text>

          <TextInput
            className="mt-8 border border-gray-200 rounded-xl px-4 py-3 text-base text-gray-900"
            placeholder="you@example.com"
            placeholderTextColor="#9ca3af"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={(text) => {
              setError('');
              setEmail(text);
            }}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={canSubmit ? handleSend : undefined}
          />

          {error ? (
            <Text className="mt-3 text-sm text-red-500">{error}</Text>
          ) : null}
        </View>

        <View className="px-6 pb-8">
          <Button label="Send Code" onPress={handleSend} loading={loading} disabled={!canSubmit} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
