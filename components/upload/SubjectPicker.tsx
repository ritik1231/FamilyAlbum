import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import type { Database } from "@/types/database";

type SubjectRow = Database["public"]["Tables"]["subjects"]["Row"];

interface Props {
  visible: boolean;
  subjects: SubjectRow[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onClose: () => void;
}

export function SubjectPicker({ visible, subjects, selectedIds, onToggle, onClose }: Props) {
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

        <Text className="text-lg font-bold text-gray-900 mb-4">Tag Children</Text>
        <Text className="text-sm text-gray-500 mb-4">
          Select who appears in these photos (optional)
        </Text>

        <ScrollView className="max-h-72" showsVerticalScrollIndicator={false}>
          {subjects.map((subject) => {
            const selected = selectedIds.includes(subject.id);
            return (
              <Pressable
                key={subject.id}
                onPress={() => onToggle(subject.id)}
                className="flex-row items-center gap-4 py-3.5 border-b border-gray-100"
              >
                <View
                  className={`w-6 h-6 rounded border-2 items-center justify-center ${
                    selected ? "bg-sky-600 border-sky-600" : "border-gray-300 bg-white"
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

        <View className="mt-5">
          <Button label={selectedIds.length > 0 ? `Done (${selectedIds.length} selected)` : "Done"} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function formatDob(dob: string): string {
  const date = new Date(dob);
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}
