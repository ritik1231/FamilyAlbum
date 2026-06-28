import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { captureError } from '@/lib/sentry';
import { FEED_PAGE_SIZE } from '@/constants';
import type { Database } from '@/types/database';

type PhotoRow = Database['public']['Tables']['photos']['Row'];

export type FeedPhoto = PhotoRow & {
  uploader_name: string;
  reaction_count: number;
  comment_count: number;
};

async function queryPhotos(
  groupId: string,
  subjectId: string | null,
  cursor?: string
): Promise<FeedPhoto[]> {
  // When filtering by subject, first get the matching photo IDs
  let allowedPhotoIds: string[] | null = null;
  if (subjectId) {
    const { data: psRows, error: psError } = await supabase
      .from('photo_subjects')
      .select('photo_id')
      .eq('subject_id', subjectId);
    if (psError) throw psError;
    allowedPhotoIds = (psRows ?? []).map((r) => r.photo_id);
    if (allowedPhotoIds.length === 0) return [];
  }

  let q = supabase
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

  if (allowedPhotoIds) q = q.in('id', allowedPhotoIds);
  if (cursor) q = q.lt('created_at', cursor);

  const { data, error } = await q;
  if (error) throw error;

  return (data ?? []).map((row: any) => ({
    ...row,
    uploader_name: row.uploader?.display_name ?? 'Unknown',
    reaction_count: Array.isArray(row.reactions) ? row.reactions.length : 0,
    comment_count: Array.isArray(row.comments) ? row.comments.length : 0,
  }));
}

export function useFeed(subjectId: string | null = null) {
  const { session } = useAuth();
  const [groupId, setGroupId] = useState<string | null>(null);
  const [photos, setPhotos] = useState<FeedPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (!session?.user.id) return;
    supabase
      .from('group_members')
      .select('group_id')
      .eq('user_id', session.user.id)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setGroupId(data?.group_id ?? null));
  }, [session?.user.id]);

  const load = useCallback(async () => {
    if (!groupId) return;
    try {
      const page = await queryPhotos(groupId, subjectId);
      setPhotos(page);
      setHasMore(page.length === FEED_PAGE_SIZE);
    } catch (err) {
      captureError(err);
    }
  }, [groupId, subjectId]);

  // Reset photos when the filter changes
  useEffect(() => {
    setPhotos([]);
    setHasMore(false);
  }, [subjectId]);

  useEffect(() => {
    if (!groupId) return;
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [groupId, load]);

  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; }, [load]);

  // Realtime: reload feed when a new photo is inserted
  useEffect(() => {
    if (!groupId) return;
    const ch = supabase
      .channel(`feed:${groupId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'photos', filter: `group_id=eq.${groupId}` },
        () => { loadRef.current(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [groupId]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function loadMore() {
    if (!groupId || !hasMore || loadingMore || photos.length === 0) return;
    setLoadingMore(true);
    try {
      const cursor = photos[photos.length - 1].created_at;
      const page = await queryPhotos(groupId, subjectId, cursor);
      setPhotos((prev) => [...prev, ...page]);
      setHasMore(page.length === FEED_PAGE_SIZE);
    } catch (err) {
      captureError(err);
    } finally {
      setLoadingMore(false);
    }
  }

  return { photos, loading, refreshing, loadingMore, hasMore, refresh, loadMore, groupId };
}
