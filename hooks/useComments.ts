import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { captureError } from '@/lib/sentry';

export type CommentWithUser = {
  id: string;
  photo_id: string;
  user_id: string;
  body: string;
  created_at: string;
  user_name: string;
};

export function useComments(photoId: string) {
  const { session } = useAuth();
  const [comments, setComments] = useState<CommentWithUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const userId = session?.user.id ?? '';

  const load = useCallback(async () => {
    if (!photoId) return;
    try {
      const { data, error } = await supabase
        .from('comments')
        .select('*, user:users!user_id(display_name)')
        .eq('photo_id', photoId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      setComments(
        (data ?? []).map((row: any) => ({
          id: row.id,
          photo_id: row.photo_id,
          user_id: row.user_id,
          body: row.body,
          created_at: row.created_at,
          user_name: row.user?.display_name ?? 'Unknown',
        }))
      );
    } catch (err) {
      captureError(err);
    }
  }, [photoId]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    if (!photoId) return;
    const ch = supabase
      .channel(`comments:${photoId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'comments', filter: `photo_id=eq.${photoId}` },
        () => { load(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [photoId, load]);

  const addComment = useCallback(async (body: string): Promise<boolean> => {
    if (!userId || !body.trim()) return false;
    setSubmitting(true);
    try {
      const { error } = await supabase.from('comments').insert({
        photo_id: photoId,
        user_id: userId,
        body: body.trim(),
      });
      if (error) throw error;
      return true;
    } catch (err) {
      captureError(err);
      return false;
    } finally {
      setSubmitting(false);
    }
  }, [userId, photoId]);

  const removeComment = useCallback(async (commentId: string) => {
    try {
      const { error } = await supabase.from('comments').delete().eq('id', commentId);
      if (error) throw error;
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      captureError(err);
    }
  }, []);

  return { comments, loading, submitting, addComment, removeComment, userId };
}
