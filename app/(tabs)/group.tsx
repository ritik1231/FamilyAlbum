import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGroup, type GroupMember } from '@/hooks/useGroup';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { captureError } from '@/lib/sentry';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import type { Database } from '@/types/database';

type SubjectRow = Database['public']['Tables']['subjects']['Row'];

const ROLE_LABEL: Record<GroupMember['role'], string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  viewer: 'Viewer',
};

const ROLE_STYLE: Record<GroupMember['role'], string> = {
  owner: 'bg-brand-100 text-brand-700',
  admin: 'bg-amber-100 text-amber-700',
  member: 'bg-gray-100 text-gray-600',
  viewer: 'bg-gray-100 text-gray-500',
};

function MemberRow({ member, isCurrentUser, canRemove, onRemove }: {
  member: GroupMember;
  isCurrentUser: boolean;
  canRemove: boolean;
  onRemove: (member: GroupMember) => void;
}) {
  return (
    <View className="flex-row items-center py-3 border-b border-gray-50">
      <Avatar name={member.display_name} uri={member.avatar_url} size="md" />
      <View className="flex-1 ml-3">
        <Text className="text-base font-medium text-gray-900">
          {member.display_name}{isCurrentUser ? ' (you)' : ''}
        </Text>
      </View>
      <View className="flex-row items-center gap-2">
        <View className={`px-2 py-0.5 rounded-full ${ROLE_STYLE[member.role]}`}>
          <Text className="text-xs font-medium">{ROLE_LABEL[member.role]}</Text>
        </View>
        {canRemove && !isCurrentUser ? (
          <TouchableOpacity onPress={() => onRemove(member)} className="p-1">
            <Text className="text-red-400 text-lg">×</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

function ChildChip({ subject }: { subject: SubjectRow }) {
  return (
    <View className="flex-row items-center bg-purple-50 rounded-full px-3 py-2 mr-2 mb-2">
      <Text className="text-base mr-1">👶</Text>
      <Text className="text-sm font-medium text-purple-800">{subject.name}</Text>
    </View>
  );
}

interface RenameModalProps {
  visible: boolean;
  currentName: string;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}

function RenameModal({ visible, currentName, onSave, onClose }: RenameModalProps) {
  const [name, setName] = useState(currentName);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const trimmed = name.trim();
    if (trimmed.length < 3) { Alert.alert('Name too short', 'Group name must be at least 3 characters.'); return; }
    setSaving(true);
    try {
      await onSave(trimmed);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black/50 items-center justify-center px-6">
        <View className="bg-white rounded-2xl p-6 w-full">
          <Text className="text-lg font-bold text-gray-900 mb-4">Rename Group</Text>
          <View className="border border-gray-200 rounded-xl overflow-hidden mb-4">
            <TextInput
              className="px-4 py-3 text-base text-gray-900"
              value={name}
              onChangeText={setName}
              maxLength={50}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />
          </View>
          <View className="flex-row gap-3">
            <Pressable
              onPress={onClose}
              className="flex-1 border border-gray-200 rounded-xl py-3 items-center"
            >
              <Text className="text-gray-600 font-medium">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              disabled={saving}
              className="flex-1 bg-sky-600 rounded-xl py-3 items-center"
            >
              {saving ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Text className="text-white font-semibold">Save</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function GroupScreen() {
  const router = useRouter();
  const { profile, refreshGroup } = useAuth();
  const { group, members, subjects, loading, refresh } = useGroup();
  const [refreshing, setRefreshing] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);

  const myMembership = members.find((m) => m.user_id === profile?.id);
  const isOwnerOrAdmin = myMembership?.role === 'owner' || myMembership?.role === 'admin';
  const isOwner = myMembership?.role === 'owner';

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  async function handleShare() {
    if (!group) return;
    try {
      await Share.share({
        message: `Join our family album! Enter code ${group.invite_code} in the app.`,
        title: `Join ${group.name}`,
      });
    } catch (err) {
      captureError(err as Error);
    }
  }

  async function handleRenameGroup(newName: string) {
    if (!group) return;
    try {
      const { error } = await supabase.from('groups').update({ name: newName }).eq('id', group.id);
      if (error) throw error;
      await refresh();
    } catch (err) {
      captureError(err as Error);
      Alert.alert('Error', 'Could not rename group. Please try again.');
      throw err;
    }
  }

  function confirmLeaveGroup() {
    Alert.alert(
      'Leave group',
      'Are you sure you want to leave this group? You will lose access to the family album.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: handleLeaveGroup },
      ]
    );
  }

  async function handleLeaveGroup() {
    if (!group || !profile) return;
    try {
      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('group_id', group.id)
        .eq('user_id', profile.id);
      if (error) throw error;
      await refreshGroup();
      router.replace('/(onboarding)/create-group');
    } catch (err) {
      captureError(err as Error);
      Alert.alert('Error', 'Could not leave group. Please try again.');
    }
  }

  function confirmDeleteGroup() {
    Alert.alert(
      'Delete group',
      `Permanently delete "${group?.name}"? All photos and data will be lost. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Are you sure?', 'This will permanently delete all family photos.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete permanently', style: 'destructive', onPress: handleDeleteGroup },
            ]),
        },
      ]
    );
  }

  async function handleDeleteGroup() {
    if (!group) return;
    try {
      const { error } = await supabase.from('groups').delete().eq('id', group.id);
      if (error) throw error;
      await refreshGroup();
      router.replace('/(onboarding)/create-group');
    } catch (err) {
      captureError(err as Error);
      Alert.alert('Error', 'Could not delete group. Please try again.');
    }
  }

  function confirmRemoveMember(member: GroupMember) {
    Alert.alert(
      'Remove member',
      `Remove ${member.display_name} from the group?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeMember(member),
        },
      ]
    );
  }

  async function removeMember(member: GroupMember) {
    try {
      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('id', member.id);
      if (error) throw error;
      await refresh();
    } catch (err) {
      captureError(err as Error);
      Alert.alert('Error', 'Could not remove member. Please try again.');
    }
  }

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center">
        <ActivityIndicator size="large" color="#0284c7" />
      </SafeAreaView>
    );
  }

  if (!group) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <EmptyState
          icon="👨‍👩‍👧"
          title="No group yet"
          subtitle="Create a family group or join one with an invite code."
        />
        <View className="px-6 pb-8 gap-3">
          <Button label="Create a Group" onPress={() => router.push('/(onboarding)/create-group')} />
          <Button
            label="Join with Invite Code"
            onPress={() => router.push('/(onboarding)/join-group')}
            variant="secondary"
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-8"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0284c7" />}
      >
        {/* Header */}
        <View className="px-6 pt-6 pb-4">
          <Text className="text-2xl font-bold text-gray-900">{group.name}</Text>
          <Text className="mt-0.5 text-sm text-gray-500">{members.length} member{members.length !== 1 ? 's' : ''}</Text>
        </View>

        {/* Invite code card */}
        <View className="mx-6 mb-6 bg-brand-50 rounded-2xl p-4">
          <Text className="text-xs font-semibold text-brand-600 uppercase tracking-wider mb-2">Invite Code</Text>
          <Text className="text-4xl font-bold text-brand-700 tracking-widest mb-3">{group.invite_code}</Text>
          <Button label="Share Invite Code" onPress={handleShare} variant="secondary" />
        </View>

        {/* Children */}
        <View className="px-6 mb-6">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-base font-semibold text-gray-900">Children</Text>
            {isOwnerOrAdmin ? (
              <TouchableOpacity
                onPress={() => router.push({ pathname: '/(onboarding)/add-child', params: { groupId: group.id } })}
              >
                <Text className="text-sm text-brand-600 font-medium">+ Add Child</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {subjects.length === 0 ? (
            <Text className="text-sm text-gray-400 italic">No children added yet.</Text>
          ) : (
            <View className="flex-row flex-wrap">
              {subjects.map((s) => <ChildChip key={s.id} subject={s} />)}
            </View>
          )}
        </View>

        {/* Members */}
        <View className="px-6">
          <Text className="text-base font-semibold text-gray-900 mb-1">Members</Text>
          {members.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              isCurrentUser={m.user_id === profile?.id}
              canRemove={isOwnerOrAdmin}
              onRemove={confirmRemoveMember}
            />
          ))}
        </View>

        {/* Group settings */}
        <View className="px-6 mt-8 gap-3">
          <Text className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Group Settings
          </Text>
          {isOwnerOrAdmin && (
            <TouchableOpacity
              onPress={() => setShowRenameModal(true)}
              className="bg-white rounded-xl px-4 py-3.5 border border-gray-100"
            >
              <Text className="text-base text-gray-900">Rename group</Text>
            </TouchableOpacity>
          )}
          {!isOwner && (
            <TouchableOpacity
              onPress={confirmLeaveGroup}
              className="bg-white rounded-xl px-4 py-3.5 border border-gray-100"
            >
              <Text className="text-base text-red-500">Leave group</Text>
            </TouchableOpacity>
          )}
          {isOwner && (
            <TouchableOpacity
              onPress={confirmDeleteGroup}
              className="bg-white rounded-xl px-4 py-3.5 border border-red-50"
            >
              <Text className="text-base text-red-500">Delete group</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {group && (
        <RenameModal
          visible={showRenameModal}
          currentName={group.name}
          onSave={handleRenameGroup}
          onClose={() => setShowRenameModal(false)}
        />
      )}
    </SafeAreaView>
  );
}
