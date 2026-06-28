import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { captureError } from '@/lib/sentry';
import type { Database } from '@/types/database';

type SubjectRow = Database['public']['Tables']['subjects']['Row'];

export function useSubjects(groupId: string | null) {
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);

  useEffect(() => {
    if (!groupId) return;
    supabase
      .from('subjects')
      .select('*')
      .eq('group_id', groupId)
      .order('name')
      .then(({ data, error }) => {
        if (error) { captureError(error); return; }
        setSubjects(data ?? []);
      });
  }, [groupId]);

  return subjects;
}
