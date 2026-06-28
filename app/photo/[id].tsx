import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system';
import { supabase } from '@/lib/supabase';
import { captureError } from '@/lib/sentry';
import { FEED_PAGE_SIZE } from '@/constants';
import { ReactionBar } from '@/components/photo/ReactionBar';
import { CommentList } from '@/components/photo/CommentList';
import { TagSheet } from '@/components/photo/TagSheet';
import { useComments } from '@/hooks/useComments';
import { usePhotoSubjects } from '@/hooks/usePhotoSubjects';
import type { FeedPhoto } from '@/hooks/useFeed';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

async function fetchGroupPhotos(groupId: string): Promise<FeedPhoto[]> {
  const { data, error } = await supabase
    .from('photos')
    .select(`
      *,
      uploader:users!uploader_id(display_name),
      reactions(id),
      comments(id)
    `)
    .eq('group_id', groupId)
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(FEED_PAGE_SIZE);

  if (error) throw error;

  return (data ?? []).map((row: any) => ({
    ...row,
    uploader_name: row.uploader?.display_name ?? 'Unknown',
    reaction_count: Array.isArray(row.reactions) ? row.reactions.length : 0,
    comment_count: Array.isArray(row.comments) ? row.comments.length : 0,
  }));
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function PhotoViewerItem({ photo }: { photo: FeedPhoto }) {
  return (
    // width must be exact SCREEN_WIDTH for pagingEnabled to work correctly
    <View style={{ width: SCREEN_WIDTH }} className="flex-1 bg-black">
      <Image
        source={{ uri: photo.file_url }}
        className="flex-1"
        resizeMode="contain"
      />
      {photo.media_type === 'video' && (
        <View className="absolute inset-0 items-center justify-center">
          <View className="bg-white/20 rounded-full w-16 h-16 items-center justify-center">
            <Text className="text-white text-3xl ml-1">▶</Text>
          </View>
          <Text className="text-white/60 text-xs mt-3">Video playback coming soon</Text>
        </View>
      )}
    </View>
  );
}

interface CommentsModalProps {
  photoId: string;
  onClose: () => void;
}

function CommentsModal({ photoId, onClose }: CommentsModalProps) {
  const { comments, loading, submitting, addComment, removeComment, userId } = useComments(photoId);
  const [text, setText] = useState('');

  async function handleSend() {
    const ok = await addComment(text);
    if (ok) setText('');
  }

  return (
    <Modal animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable className="absolute inset-0" onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View
            className="bg-gray-900 rounded-t-3xl overflow-hidden"
            style={{ maxHeight: SCREEN_HEIGHT * 0.75 }}
          >
            {/* Handle */}
            <View className="items-center pt-3 pb-1">
              <View className="w-10 h-1 bg-white/20 rounded-full" />
            </View>
            {/* Header */}
            <View className="flex-row items-center justify-between px-5 py-3 border-b border-white/10">
              <Text className="text-white font-semibold text-base">Comments</Text>
              <Pressable onPress={onClose} hitSlop={8}>
                <Text className="text-white/50 text-lg">✕</Text>
              </Pressable>
            </View>
            {/* Comment list */}
            {loading ? (
              <View className="py-12 items-center">
                <ActivityIndicator color="white" />
              </View>
            ) : (
              <ScrollView className="flex-1 pt-4" keyboardShouldPersistTaps="handled">
                <CommentList comments={comments} currentUserId={userId} onDelete={removeComment} />
              </ScrollView>
            )}
            {/* Input row */}
            <View className="flex-row items-end gap-2 px-4 py-3 border-t border-white/10">
              <TextInput
                className="flex-1 bg-white/10 text-white rounded-2xl px-4 py-3 text-sm"
                placeholder="Add a comment..."
                placeholderTextColor="rgba(255,255,255,0.4)"
                value={text}
                onChangeText={setText}
                multiline
                returnKeyType="send"
                blurOnSubmit
                onSubmitEditing={handleSend}
              />
              <Pressable
                onPress={handleSend}
                disabled={!text.trim() || submitting}
                className={`w-10 h-10 rounded-full items-center justify-center ${
                  text.trim() && !submitting ? 'bg-blue-500' : 'bg-white/10'
                }`}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Text className="text-white font-bold">↑</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export default function PhotoDetailScreen() {
  const router = useRouter();
  const { id, groupId, initialIndex } = useLocalSearchParams<{
    id: string;
    groupId: string;
    initialIndex: string;
  }>();

  const [photos, setPhotos] = useState<FeedPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(
    () => parseInt(initialIndex ?? '0', 10) || 0
  );
  const [showComments, setShowComments] = useState(false);
  const [showTagSheet, setShowTagSheet] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 });

  useEffect(() => {
    if (!groupId) return;
    fetchGroupPhotos(groupId)
      .then((data) => {
        setPhotos(data);
        const idx = data.findIndex((p) => p.id === id);
        if (idx !== -1) setCurrentIndex(idx);
      })
      .catch(captureError)
      .finally(() => setLoading(false));
  }, [groupId, id]);

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: SCREEN_WIDTH,
      offset: SCREEN_WIDTH * index,
      index,
    }),
    []
  );

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: Array<{ index: number | null }> }) => {
      if (viewableItems[0]?.index != null) {
        setCurrentIndex(viewableItems[0].index);
      }
    },
    []
  );

  async function handleDownload() {
    const photo = photos[currentIndex];
    if (!photo || downloading) return;
    try {
      const MediaLibrary = await import('expo-media-library');
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please allow access to your photo library to save media.');
        return;
      }
      setDownloading(true);
      const ext = photo.media_type === 'video' ? 'mp4' : 'jpg';
      const localUri = `${FileSystem.cacheDirectory}download_${photo.id}.${ext}`;
      const { uri } = await FileSystem.downloadAsync(photo.file_url, localUri);
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert('Saved', 'Photo saved to your camera roll.');
    } catch (err) {
      captureError(err as Error);
      Alert.alert('Download failed', 'Could not save the photo. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

  const currentPhoto = photos[currentIndex] ?? null;
  const { taggedSubjects } = usePhotoSubjects(currentPhoto?.id ?? '');

  if (loading) {
    return (
      <View className="flex-1 bg-black items-center justify-center">
        <ActivityIndicator color="white" size="large" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-black">
      {/* Top overlay: back button + counter */}
      <SafeAreaView edges={['top']} className="absolute top-0 left-0 right-0 z-10">
        <View className="flex-row items-center justify-between px-4 py-2">
          <Pressable
            onPress={() => router.back()}
            className="bg-black/50 rounded-full px-4 py-2"
            hitSlop={8}
          >
            <Text className="text-white font-medium text-sm">← Back</Text>
          </Pressable>
          {photos.length > 1 && (
            <Text className="text-white/70 text-xs bg-black/40 px-3 py-1.5 rounded-full">
              {currentIndex + 1} / {photos.length}
            </Text>
          )}
        </View>
      </SafeAreaView>

      <FlatList
        data={photos}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PhotoViewerItem photo={item} />}
        getItemLayout={getItemLayout}
        initialScrollIndex={currentIndex}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig.current}
        removeClippedSubviews
        maxToRenderPerBatch={3}
        windowSize={3}
      />

      {/* Bottom interaction panel */}
      {currentPhoto && (
        <SafeAreaView edges={['bottom']} className="absolute bottom-0 left-0 right-0">
          <View className="px-5 pb-4 pt-4 bg-black/70">
            <Text className="text-white font-semibold text-sm">{currentPhoto.uploader_name}</Text>
            <Text className="text-white/50 text-xs mt-0.5">{formatDate(currentPhoto.created_at)}</Text>
            <View className="mt-3">
              <ReactionBar photoId={currentPhoto.id} />
            </View>
            {/* Tagged subjects */}
            {taggedSubjects.length > 0 && (
              <View className="flex-row flex-wrap gap-2 mt-3">
                {taggedSubjects.map((s) => (
                  <View key={s.id} className="bg-white/20 rounded-full px-3 py-1">
                    <Text className="text-white text-xs font-medium">{s.name}</Text>
                  </View>
                ))}
              </View>
            )}
            <View className="flex-row items-center gap-5 mt-3">
              <Pressable
                onPress={() => setShowComments(true)}
                className="flex-row items-center gap-1.5"
                hitSlop={8}
              >
                <Text className="text-white/70 text-base">💬</Text>
                {currentPhoto.comment_count > 0 && (
                  <Text className="text-white/70 text-sm">{currentPhoto.comment_count}</Text>
                )}
              </Pressable>
              <Pressable
                onPress={handleDownload}
                disabled={downloading}
                className="flex-row items-center gap-1.5"
                hitSlop={8}
              >
                {downloading ? (
                  <ActivityIndicator size="small" color="rgba(255,255,255,0.7)" />
                ) : (
                  <Text className="text-white/70 text-sm">⬇ Save</Text>
                )}
              </Pressable>
              <Pressable
                onPress={() => setShowTagSheet(true)}
                className="flex-row items-center gap-1.5"
                hitSlop={8}
              >
                <Text className="text-white/70 text-sm">
                  {taggedSubjects.length > 0 ? '🏷 Edit tags' : '🏷 Tag'}
                </Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      )}

      {/* Comments modal — conditionally rendered so hook only runs when open */}
      {showComments && currentPhoto && (
        <CommentsModal
          photoId={currentPhoto.id}
          onClose={() => setShowComments(false)}
        />
      )}

      {showTagSheet && currentPhoto && (
        <TagSheet
          visible={showTagSheet}
          photoId={currentPhoto.id}
          groupId={currentPhoto.group_id}
          onClose={() => setShowTagSheet(false)}
        />
      )}
    </View>
  );
}
