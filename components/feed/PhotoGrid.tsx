import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { PhotoCard } from './PhotoCard';
import type { FeedPhoto } from '@/hooks/useFeed';

interface PhotoGridProps {
  photos: FeedPhoto[];
  refreshing: boolean;
  loadingMore: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  onPhotoPress: (photo: FeedPhoto, index: number) => void;
}

export function PhotoGrid({
  photos,
  refreshing,
  loadingMore,
  onRefresh,
  onLoadMore,
  onPhotoPress,
}: PhotoGridProps) {
  return (
    <FlatList
      data={photos}
      numColumns={3}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => (
        <PhotoCard photo={item} onPress={() => onPhotoPress(item, index)} />
      )}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0284c7" />
      }
      onEndReached={onLoadMore}
      onEndReachedThreshold={0.3}
      ListEmptyComponent={
        <EmptyState
          icon="📷"
          title="No photos yet"
          subtitle="Upload your first photo and share it with your family."
        />
      }
      ListFooterComponent={
        loadingMore ? (
          <View className="py-4 items-center">
            <ActivityIndicator color="#0284c7" />
          </View>
        ) : null
      }
      contentContainerStyle={{ flexGrow: 1 }}
    />
  );
}
