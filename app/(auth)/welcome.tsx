import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 items-center justify-center px-6">
        <View className="w-24 h-24 rounded-3xl bg-brand-100 items-center justify-center mb-8">
          <Text className="text-5xl">📸</Text>
        </View>
        <Text className="text-3xl font-bold text-gray-900 text-center">FamilyAlbum</Text>
        <Text className="mt-3 text-base text-gray-500 text-center leading-6">
          Share precious moments with{'\n'}everyone who matters
        </Text>
      </View>

      <View className="px-6 pb-8">
        <Button label="Get Started" onPress={() => router.push('/(auth)/phone')} />
      </View>
    </SafeAreaView>
  );
}
