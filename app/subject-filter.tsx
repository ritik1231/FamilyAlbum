import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFeed } from '@/hooks/useFeed';
import { useSubjects } from '@/hooks/useSubjects';
import { PhotoGrid } from '@/components/feed/PhotoGrid';
import { SkeletonGrid } from '@/components/feed/SkeletonGrid';
import { EmptyState } from '@/components/ui/EmptyState';
import type { FeedPhoto } from '@/hooks/useFeed';

export default function SubjectFilterScreen() {
  const router = useRouter();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const { photos, loading, refreshing, loadingMore, hasMore, refresh, loadMore, groupId } =
    useFeed(selectedSubjectId);
  const subjects = useSubjects(groupId);

  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId);

  function handlePhotoPress(photo: FeedPhoto, index: number) {
    router.push({
      pathname: '/photo/[id]',
      params: { id: photo.id, groupId: photo.group_id, initialIndex: String(index) },
    });
  }

  if (subjects.length === 0 && !loading) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={['top']}>
        <View className="px-4 py-3 border-b border-gray-100 flex-row items-center gap-3">
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text className="text-sky-600 text-sm font-medium">← Back</Text>
          </Pressable>
          <Text className="text-lg font-bold text-gray-900">Kids View</Text>
        </View>
        <EmptyState
          icon="👶"
          title="No children added yet"
          subtitle="Ask the group owner to add children to enable filtering."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      {/* Header */}
      <View className="px-4 py-3 border-b border-gray-100 flex-row items-center gap-3">
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text className="text-sky-600 text-sm font-medium">← Back</Text>
        </Pressable>
        <Text className="text-lg font-bold text-gray-900 flex-1">
          {selectedSubject ? selectedSubject.name : 'Kids View'}
        </Text>
        {selectedSubjectId && (
          <Pressable onPress={() => setSelectedSubjectId(null)} hitSlop={8}>
            <Text className="text-sky-600 text-sm">Show all</Text>
          </Pressable>
        )}
      </View>

      {/* Subject grid — shown when no subject is selected */}
      {!selectedSubjectId && (
        <View className="border-b border-gray-100 pb-4">
          <Text className="px-4 pt-4 pb-3 text-sm text-gray-500 font-medium">
            Tap a child to see their photos
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16 }}
          >
            {subjects.map((subject) => (
              <Pressable
                key={subject.id}
                onPress={() => setSelectedSubjectId(subject.id)}
                className="items-center mr-5"
              >
                <View className="w-16 h-16 rounded-full bg-sky-100 items-center justify-center mb-1.5">
                  <Text className="text-2xl">👶</Text>
                </View>
                <Text className="text-xs text-gray-700 font-medium text-center" numberOfLines={1}>
                  {subject.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Photo grid */}
      {loading ? (
        <SkeletonGrid />
      ) : selectedSubjectId ? (
        <PhotoGrid
          photos={photos}
          refreshing={refreshing}
          loadingMore={loadingMore}
          onRefresh={refresh}
          onLoadMore={loadMore}
          onPhotoPress={handlePhotoPress}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <Text className="text-gray-400 text-sm">Select a child above to see their photos</Text>
        </View>
      )}
    </SafeAreaView>
  );
}
