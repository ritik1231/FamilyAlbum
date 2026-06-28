import { Pressable, Text, View } from 'react-native';
import type { CommentWithUser } from '@/hooks/useComments';

interface Props {
  comments: CommentWithUser[];
  currentUserId: string;
  onDelete: (id: string) => void;
}

export function CommentList({ comments, currentUserId, onDelete }: Props) {
  if (comments.length === 0) {
    return (
      <View className="py-12 items-center">
        <Text className="text-white/40 text-sm">No comments yet. Be the first!</Text>
      </View>
    );
  }

  return (
    <View className="gap-5 pb-4">
      {comments.map((comment) => (
        <View key={comment.id} className="flex-row gap-3 px-4">
          <View className="flex-1">
            <View className="flex-row items-center gap-2 mb-0.5">
              <Text className="text-white font-semibold text-sm">{comment.user_name}</Text>
              <Text className="text-white/40 text-xs">{formatTime(comment.created_at)}</Text>
            </View>
            <Text className="text-white/90 text-sm leading-5">{comment.body}</Text>
          </View>
          {comment.user_id === currentUserId && (
            <Pressable onPress={() => onDelete(comment.id)} hitSlop={8} className="pt-0.5 pl-2">
              <Text className="text-white/30 text-sm">✕</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMins = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
