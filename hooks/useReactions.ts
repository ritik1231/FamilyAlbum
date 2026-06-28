import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { captureError } from '@/lib/sentry';
import { REACTIONS, type Reaction } from '@/constants';

export type ReactionSummary = {
  emoji: Reaction;
  count: number;
  hasReacted: boolean;
};

type RawRow = { id: string; user_id: string; emoji: Reaction };

function buildSummary(rows: RawRow[], userId: string): ReactionSummary[] {
  return REACTIONS.map((emoji) => {
    const matches = rows.filter((r) => r.emoji === emoji);
    return { emoji, count: matches.length, hasReacted: matches.some((r) => r.user_id === userId) };
  });
}

export function useReactions(photoId: string) {
  const { session } = useAuth();
  const [rows, setRows] = useState<RawRow[]>([]);
  const userId = session?.user.id ?? '';

  const load = useCallback(async () => {
    if (!photoId) return;
    try {
      const { data, error } = await supabase
        .from('reactions')
        .select('id, user_id, emoji')
        .eq('photo_id', photoId);
      if (error) throw error;
      setRows((data ?? []) as RawRow[]);
    } catch (err) {
      captureError(err);
    }
  }, [photoId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!photoId) return;
    const ch = supabase
      .channel(`reactions:${photoId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reactions', filter: `photo_id=eq.${photoId}` },
        () => { load(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [photoId, load]);

  const toggle = useCallback(async (emoji: Reaction) => {
    if (!userId) return;
    const existing = rows.find((r) => r.user_id === userId && r.emoji === emoji);
    try {
      if (existing) {
        const { error } = await supabase.from('reactions').delete().eq('id', existing.id);
        if (error) throw error;
        setRows((prev) => prev.filter((r) => r.id !== existing.id));
      } else {
        const { data, error } = await supabase
          .from('reactions')
          .insert({ photo_id: photoId, user_id: userId, emoji })
          .select('id, user_id, emoji')
          .single();
        if (error) throw error;
        if (data) setRows((prev) => [...prev, data as RawRow]);
      }
    } catch (err) {
      captureError(err);
    }
  }, [rows, userId, photoId]);

  return { summary: buildSummary(rows, userId), toggle };
}
