import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { captureError } from '@/lib/sentry';
import { useAuth } from '@/hooks/useAuth';
import type { Database } from '@/types/database';

type GroupRow = Database['public']['Tables']['groups']['Row'];
type SubjectRow = Database['public']['Tables']['subjects']['Row'];

export interface GroupMember {
  id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  notifications_enabled: boolean;
  joined_at: string;
  display_name: string;
  avatar_url: string | null;
}

interface UseGroupResult {
  group: GroupRow | null;
  members: GroupMember[];
  subjects: SubjectRow[];
  loading: boolean;
  refresh: () => Promise<void>;
}

export function useGroup(): UseGroupResult {
  const { session } = useAuth();
  const [group, setGroup] = useState<GroupRow | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGroup = useCallback(async () => {
    if (!session?.user.id) {
      setLoading(false);
      return;
    }

    try {
      const { data: membership } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', session.user.id)
        .limit(1)
        .maybeSingle();

      if (!membership) {
        setGroup(null);
        setMembers([]);
        setSubjects([]);
        return;
      }

      const groupId = membership.group_id;

      const [groupResult, membershipsResult, subjectsResult] = await Promise.all([
        supabase.from('groups').select('*').eq('id', groupId).single(),
        supabase
          .from('group_members')
          .select('id, user_id, role, notifications_enabled, joined_at')
          .eq('group_id', groupId)
          .order('joined_at', { ascending: true }),
        supabase.from('subjects').select('*').eq('group_id', groupId).order('name'),
      ]);

      if (groupResult.data) setGroup(groupResult.data);
      if (subjectsResult.data) setSubjects(subjectsResult.data);

      if (membershipsResult.data && membershipsResult.data.length > 0) {
        const userIds = membershipsResult.data.map((m) => m.user_id);
        const { data: profiles } = await supabase
          .from('users')
          .select('id, display_name, avatar_url')
          .in('id', userIds);

        const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]));
        setMembers(
          membershipsResult.data.map((m) => ({
            id: m.id,
            user_id: m.user_id,
            role: m.role,
            notifications_enabled: m.notifications_enabled,
            joined_at: m.joined_at,
            display_name: profileMap[m.user_id]?.display_name ?? 'Unknown',
            avatar_url: profileMap[m.user_id]?.avatar_url ?? null,
          }))
        );
      }
    } catch (err) {
      captureError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [session?.user.id]);

  useEffect(() => {
    fetchGroup();
  }, [fetchGroup]);

  return { group, members, subjects, loading, refresh: fetchGroup };
}
