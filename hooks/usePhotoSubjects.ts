import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { captureError } from '@/lib/sentry';
import type { Database } from '@/types/database';

type SubjectRow = Database['public']['Tables']['subjects']['Row'];

export function usePhotoSubjects(photoId: string) {
  const { session } = useAuth();
  const [taggedIds, setTaggedIds] = useState<string[]>([]);
  const [taggedSubjects, setTaggedSubjects] = useState<SubjectRow[]>([]);
  const userId = session?.user.id ?? '';

  const load = useCallback(async () => {
    if (!photoId) return;
    try {
      const { data: psRows, error: psError } = await supabase
        .from('photo_subjects')
        .select('subject_id')
        .eq('photo_id', photoId);
      if (psError) throw psError;

      const ids = (psRows ?? []).map((r) => r.subject_id);
      setTaggedIds(ids);

      if (ids.length === 0) {
        setTaggedSubjects([]);
        return;
      }

      const { data: subjectsData, error: subjectsError } = await supabase
        .from('subjects')
        .select('*')
        .in('id', ids);
      if (subjectsError) throw subjectsError;
      setTaggedSubjects(subjectsData ?? []);
    } catch (err) {
      captureError(err);
    }
  }, [photoId]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = useCallback(
    async (subjectId: string, allSubjects: SubjectRow[]) => {
      if (!userId || !photoId) return;
      const isTagged = taggedIds.includes(subjectId);
      try {
        if (isTagged) {
          const { error } = await supabase
            .from('photo_subjects')
            .delete()
            .eq('photo_id', photoId)
            .eq('subject_id', subjectId);
          if (error) throw error;
          setTaggedIds((prev) => prev.filter((id) => id !== subjectId));
          setTaggedSubjects((prev) => prev.filter((s) => s.id !== subjectId));
        } else {
          const { error } = await supabase.from('photo_subjects').insert({
            photo_id: photoId,
            subject_id: subjectId,
            confidence_score: 1.0,
            tagged_by: userId,
          });
          if (error) throw error;
          setTaggedIds((prev) => [...prev, subjectId]);
          const subject = allSubjects.find((s) => s.id === subjectId);
          if (subject) setTaggedSubjects((prev) => [...prev, subject]);
        }
      } catch (err) {
        captureError(err);
      }
    },
    [taggedIds, userId, photoId]
  );

  return { taggedIds, taggedSubjects, toggle };
}
