import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { usePhotoSubjects } from '@/hooks/usePhotoSubjects';
import { useSubjects } from '@/hooks/useSubjects';
import { Button } from '@/components/ui/Button';

interface Props {
  visible: boolean;
  photoId: string;
  groupId: string;
  onClose: () => void;
}

export function TagSheet({ visible, photoId, groupId, onClose }: Props) {
  const subjects = useSubjects(groupId);
  const { taggedIds, toggle } = usePhotoSubjects(photoId);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable className="flex-1 bg-black/40" onPress={onClose} />

      <View className="bg-white rounded-t-3xl px-5 pt-4 pb-10">
        <View className="w-10 h-1 bg-gray-200 rounded-full self-center mb-4" />

        <Text className="text-lg font-bold text-gray-900 mb-1">Tag Children</Text>
        <Text className="text-sm text-gray-500 mb-4">Who appears in this photo?</Text>

        {subjects.length === 0 ? (
          <View className="py-8 items-center">
            <Text className="text-gray-400 text-sm">No children added to this group yet.</Text>
          </View>
        ) : (
          <ScrollView className="max-h-72" showsVerticalScrollIndicator={false}>
            {subjects.map((subject) => {
              const selected = taggedIds.includes(subject.id);
              return (
                <Pressable
                  key={subject.id}
                  onPress={() => toggle(subject.id, subjects)}
                  className="flex-row items-center gap-4 py-3.5 border-b border-gray-100"
                >
                  <View
                    className={`w-6 h-6 rounded border-2 items-center justify-center ${
                      selected ? 'bg-sky-600 border-sky-600' : 'border-gray-300 bg-white'
                    }`}
                  >
                    {selected && <Text className="text-white text-xs font-bold">✓</Text>}
                  </View>
                  <View className="flex-1">
                    <Text className="text-base text-gray-900 font-medium">{subject.name}</Text>
                    {subject.date_of_birth && (
                      <Text className="text-xs text-gray-400">{formatDob(subject.date_of_birth)}</Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <View className="mt-5">
          <Button label="Done" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function formatDob(dob: string): string {
  return new Date(dob).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
