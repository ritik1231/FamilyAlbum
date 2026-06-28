import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFeed } from '@/hooks/useFeed';
import { useSubjects } from '@/hooks/useSubjects';
import { PhotoGrid } from '@/components/feed/PhotoGrid';
import { SkeletonGrid } from '@/components/feed/SkeletonGrid';
import type { FeedPhoto } from '@/hooks/useFeed';

export default function HomeScreen() {
  const router = useRouter();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const { photos, loading, refreshing, loadingMore, hasMore, refresh, loadMore, groupId } =
    useFeed(selectedSubjectId);
  const subjects = useSubjects(groupId);

  function handlePhotoPress(photo: FeedPhoto, index: number) {
    router.push({
      pathname: '/photo/[id]',
      params: { id: photo.id, groupId: photo.group_id, initialIndex: String(index) },
    });
  }

  function toggleSubject(id: string) {
    setSelectedSubjectId((prev) => (prev === id ? null : id));
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      {/* Header */}
      <View className="px-4 py-3 border-b border-gray-100 flex-row items-center justify-between">
        <Text className="text-xl font-bold text-gray-900">Family Album</Text>
        {subjects.length > 0 && (
          <Pressable
            onPress={() => router.push('/subject-filter')}
            hitSlop={8}
          >
            <Text className="text-sky-600 text-sm font-medium">Kids view</Text>
          </Pressable>
        )}
      </View>

      {/* Subject filter chips */}
      {subjects.length > 0 && (
        <View className="border-b border-gray-100 py-2.5">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 12 }}
          >
            <Pressable
              onPress={() => setSelectedSubjectId(null)}
              className={`px-4 py-1.5 rounded-full mr-2 ${
                !selectedSubjectId ? 'bg-sky-600' : 'bg-gray-100'
              }`}
            >
              <Text
                className={`text-sm font-medium ${
                  !selectedSubjectId ? 'text-white' : 'text-gray-600'
                }`}
              >
                All
              </Text>
            </Pressable>

            {subjects.map((subject) => {
              const active = selectedSubjectId === subject.id;
              return (
                <Pressable
                  key={subject.id}
                  onPress={() => toggleSubject(subject.id)}
                  className={`px-4 py-1.5 rounded-full mr-2 ${
                    active ? 'bg-sky-600' : 'bg-gray-100'
                  }`}
                >
                  <Text
                    className={`text-sm font-medium ${active ? 'text-white' : 'text-gray-600'}`}
                  >
                    {subject.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {loading ? (
        <SkeletonGrid />
      ) : (
        <PhotoGrid
          photos={photos}
          refreshing={refreshing}
          loadingMore={loadingMore}
          onRefresh={refresh}
          onLoadMore={loadMore}
          onPhotoPress={handlePhotoPress}
        />
      )}
    </SafeAreaView>
  );
}
