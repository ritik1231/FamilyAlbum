import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useUpload } from "@/hooks/useUpload";
import { useGroup } from "@/hooks/useGroup";
import { UploadProgress } from "@/components/upload/UploadProgress";
import { SubjectPicker } from "@/components/upload/SubjectPicker";
import { Button } from "@/components/ui/Button";

export default function UploadScreen() {
  const router = useRouter();
  const { items, isUploading, pickPhotos, pickVideos, removeItem, clearItems, uploadAll } =
    useUpload();
  const { group, subjects } = useGroup();
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [subjectPickerVisible, setSubjectPickerVisible] = useState(false);

  const allDone = items.length > 0 && items.every((i) => i.status === "done");
  const hasErrors = items.some((i) => i.status === "error");
  const pendingCount = items.filter((i) => i.status === "pending" || i.status === "error").length;

  async function handlePickPhotos() {
    try {
      await pickPhotos();
    } catch (err) {
      Alert.alert("Permission required", err instanceof Error ? err.message : "Could not open photo library.");
    }
  }

  async function handlePickVideos() {
    try {
      await pickVideos();
    } catch (err) {
      Alert.alert("Permission required", err instanceof Error ? err.message : "Could not open photo library.");
    }
  }

  async function handleUpload() {
    if (!group) {
      Alert.alert("No group", "You need to be in a group to upload photos.");
      return;
    }
    try {
      await uploadAll(group.id, selectedSubjectIds);
    } catch (err) {
      Alert.alert("Upload error", err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  function handleReset() {
    clearItems();
    setSelectedSubjectIds([]);
  }

  function toggleSubject(id: string) {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  // ─── Empty state ────────────────────────────────────────────────────────────
  if (items.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 items-center justify-center px-8 gap-3">
          <Text className="text-5xl mb-2">📷</Text>
          <Text className="text-2xl font-bold text-gray-900 text-center">Add to Album</Text>
          <Text className="text-sm text-gray-500 text-center mb-6">
            Share photos and videos with your family
          </Text>
          <View className="w-full gap-3">
            <Button label="Choose Photos" onPress={handlePickPhotos} />
            <Button label="Choose Videos" onPress={handlePickVideos} variant="secondary" />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ─── Success state ──────────────────────────────────────────────────────────
  if (allDone) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 items-center justify-center px-8 gap-4">
          <View className="w-20 h-20 rounded-full bg-green-100 items-center justify-center mb-2">
            <Text className="text-4xl">✓</Text>
          </View>
          <Text className="text-2xl font-bold text-gray-900">All uploaded!</Text>
          <Text className="text-sm text-gray-500 text-center">
            {items.length} {items.length === 1 ? "item" : "items"} shared with your family.
          </Text>
          <View className="w-full gap-3 mt-4">
            <Button
              label="View Feed"
              onPress={() => {
                handleReset();
                router.replace("/(tabs)/");
              }}
            />
            <Button label="Upload More" onPress={handleReset} variant="ghost" />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ─── Selection / uploading state ────────────────────────────────────────────
  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-gray-100">
        <Text className="text-base font-semibold text-gray-900">
          {isUploading ? "Uploading…" : `${items.length} ${items.length === 1 ? "item" : "items"} selected`}
        </Text>
        {!isUploading && (
          <Pressable onPress={handlePickPhotos} hitSlop={8}>
            <Text className="text-sm text-sky-600 font-medium">Add more</Text>
          </Pressable>
        )}
      </View>

      {/* Item list with progress */}
      <UploadProgress items={items} isUploading={isUploading} onRemove={removeItem} />

      {/* Footer */}
      {!isUploading && (
        <View className="px-4 pt-3 pb-5 gap-3 border-t border-gray-100">
          {/* Subject tagging row */}
          {subjects.length > 0 && (
            <Pressable
              onPress={() => setSubjectPickerVisible(true)}
              className="flex-row items-center justify-between py-3 px-4 bg-gray-50 rounded-xl"
            >
              <Text className="text-sm text-gray-700">
                {selectedSubjectIds.length > 0
                  ? `Tagged: ${subjects
                      .filter((s) => selectedSubjectIds.includes(s.id))
                      .map((s) => s.name)
                      .join(", ")}`
                  : "Tag children (optional)"}
              </Text>
              <Text className="text-sm text-sky-600 font-medium">
                {selectedSubjectIds.length > 0 ? "Edit" : "Add"}
              </Text>
            </Pressable>
          )}

          {hasErrors && (
            <Text className="text-xs text-red-500 text-center">
              Some items failed. Tap Upload to retry.
            </Text>
          )}

          <Button
            label={
              pendingCount > 0
                ? `Upload ${pendingCount} ${pendingCount === 1 ? "item" : "items"}`
                : "All uploaded"
            }
            onPress={handleUpload}
            disabled={pendingCount === 0}
          />
          <Button label="Cancel" onPress={handleReset} variant="ghost" />
        </View>
      )}

      <SubjectPicker
        visible={subjectPickerVisible}
        subjects={subjects}
        selectedIds={selectedSubjectIds}
        onToggle={toggleSubject}
        onClose={() => setSubjectPickerVisible(false)}
      />
    </SafeAreaView>
  );
}
