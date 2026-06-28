import { Image, Pressable, Text, View } from 'react-native';
import type { FeedPhoto } from '@/hooks/useFeed';

interface PhotoCardProps {
  photo: FeedPhoto;
  onPress: () => void;
}

export function PhotoCard({ photo, onPress }: PhotoCardProps) {
  return (
    <Pressable onPress={onPress} className="flex-1 m-0.5 aspect-square overflow-hidden">
      <Image
        source={{ uri: photo.thumb_url }}
        className="w-full h-full"
        resizeMode="cover"
      />
      {photo.media_type === 'video' && (
        <View className="absolute inset-0 items-center justify-center">
          <View className="bg-black/50 rounded-full w-9 h-9 items-center justify-center">
            <Text className="text-white text-sm ml-0.5">▶</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}
