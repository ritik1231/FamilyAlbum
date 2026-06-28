import { Pressable, Text, View } from 'react-native';
import { useReactions } from '@/hooks/useReactions';

interface Props {
  photoId: string;
}

export function ReactionBar({ photoId }: Props) {
  const { summary, toggle } = useReactions(photoId);

  return (
    <View className="flex-row gap-2">
      {summary.map(({ emoji, count, hasReacted }) => (
        <Pressable
          key={emoji}
          onPress={() => toggle(emoji)}
          hitSlop={4}
          className={`flex-row items-center gap-1 px-3 py-1.5 rounded-full ${
            hasReacted ? 'bg-white/30' : 'bg-white/10'
          }`}
        >
          <Text className="text-base">{emoji}</Text>
          {count > 0 && (
            <Text className={`text-xs font-semibold ${hasReacted ? 'text-white' : 'text-white/60'}`}>
              {count}
            </Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}
