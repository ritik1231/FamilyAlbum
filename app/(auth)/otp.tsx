import { useEffect, useRef, useState } from 'react';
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
import { useAuth } from '@/hooks/useAuth';
import { captureError } from '@/lib/sentry';

const OTP_LENGTH = 6;

export default function OTPScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  const { sendOTP, verifyOTP } = useAuth();

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(60);

  const inputRefs = useRef<(TextInput | null)[]>(Array(OTP_LENGTH).fill(null));

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleVerify(code: string) {
    if (!email) return;
    setError('');
    setVerifying(true);
    try {
      await verifyOTP(email, code);
      // guard in _layout.tsx will redirect based on profile existence
    } catch (err) {
      captureError(err);
      setError('Invalid code. Please try again.');
      setDigits(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  }

  function handleChange(index: number, value: string) {
    const digit = value.replace(/[^0-9]/g, '').slice(-1);
    const newDigits = [...digits];
    newDigits[index] = digit;
    setDigits(newDigits);
    setError('');

    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    if (digit && newDigits.every((d) => d !== '')) {
      handleVerify(newDigits.join(''));
    }
  }

  function handleKeyPress(index: number, key: string) {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      const newDigits = [...digits];
      newDigits[index - 1] = '';
      setDigits(newDigits);
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function handleResend() {
    if (!email || cooldown > 0) return;
    try {
      await sendOTP(email);
      setCooldown(60);
      setError('');
      setDigits(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } catch (err) {
      captureError(err);
      setError('Could not resend code. Please try again.');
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
          <Text className="text-2xl font-bold text-gray-900">Check your email</Text>
          <Text className="mt-2 text-sm text-gray-500">
            Enter the 6-digit code sent to{'\n'}
            <Text className="font-medium text-gray-700">{email ?? ''}</Text>
          </Text>

          <View className="mt-8 flex-row gap-2 justify-between">
            {Array.from({ length: OTP_LENGTH }).map((_, i) => (
              <TextInput
                key={i}
                ref={(ref) => {
                  inputRefs.current[i] = ref;
                }}
                className={`flex-1 h-14 text-center text-xl font-semibold text-gray-900 border rounded-xl ${
                  error ? 'border-red-400' : 'border-gray-200'
                }`}
                keyboardType="number-pad"
                maxLength={1}
                value={digits[i]}
                onChangeText={(value) => handleChange(i, value)}
                onKeyPress={({ nativeEvent }) => handleKeyPress(i, nativeEvent.key)}
                autoFocus={i === 0}
                editable={!verifying}
                selectTextOnFocus
              />
            ))}
          </View>

          {error ? (
            <Text className="mt-3 text-sm text-red-500">{error}</Text>
          ) : null}

          {verifying ? (
            <Text className="mt-4 text-sm text-gray-500 text-center">Verifying…</Text>
          ) : null}

          <View className="mt-6 items-center">
            <Pressable onPress={handleResend} disabled={cooldown > 0}>
              <Text
                className={`text-sm font-medium ${cooldown > 0 ? 'text-gray-400' : 'text-brand-600'}`}
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
