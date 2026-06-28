import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export function SkeletonGrid() {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.3, { duration: 700 }),
        withTiming(1, { duration: 700 })
      ),
      -1
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={animatedStyle}>
      <View className="flex-row flex-wrap">
        {Array.from({ length: 12 }).map((_, i) => (
          <View key={i} className="w-1/3 aspect-square p-0.5">
            <View className="flex-1 bg-gray-200" />
          </View>
        ))}
      </View>
    </Animated.View>
  );
}
