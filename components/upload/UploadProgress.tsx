import { FlatList, Image, Pressable, Text, View } from "react-native";
import type { UploadItem } from "@/hooks/useUpload";

interface Props {
  items: UploadItem[];
  isUploading: boolean;
  onRemove: (id: string) => void;
}

export function UploadProgress({ items, isUploading, onRemove }: Props) {
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      className="flex-1"
      contentContainerClassName="px-4 pt-4 gap-3"
      renderItem={({ item }) => (
        <UploadRow item={item} isUploading={isUploading} onRemove={onRemove} />
      )}
    />
  );
}

function UploadRow({
  item,
  isUploading,
  onRemove,
}: {
  item: UploadItem;
  isUploading: boolean;
  onRemove: (id: string) => void;
}) {
  const isDone = item.status === "done";
  const isError = item.status === "error";
  const isActive = item.status === "compressing" || item.status === "uploading";

  return (
    <View className="flex-row items-center gap-3 bg-gray-50 rounded-xl p-3">
      <Image
        source={{ uri: item.uri }}
        className="w-14 h-14 rounded-lg bg-gray-200"
        resizeMode="cover"
      />

      <View className="flex-1 gap-1">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
            {statusLabel(item)}
          </Text>
          {!isUploading && !isDone && (
            <Pressable
              onPress={() => onRemove(item.id)}
              hitSlop={8}
              className="w-5 h-5 rounded-full bg-gray-200 items-center justify-center"
            >
              <Text className="text-gray-600 text-xs leading-none">✕</Text>
            </Pressable>
          )}
          {isDone && <Text className="text-green-500 text-base">✓</Text>}
          {isError && <Text className="text-red-400 text-base">✕</Text>}
        </View>

        {isActive && (
          <View className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <View
              className="h-full bg-sky-600 rounded-full"
              style={{ width: `${Math.round(item.progress * 100)}%` }}
            />
          </View>
        )}

        {isError && (
          <Text className="text-xs text-red-500" numberOfLines={2}>
            {item.error}
          </Text>
        )}

        {isDone && (
          <Text className="text-xs text-green-600">Uploaded successfully</Text>
        )}

        {item.status === "pending" && (
          <Text className="text-xs text-gray-400">Ready to upload</Text>
        )}
      </View>
    </View>
  );
}

function statusLabel(item: UploadItem): string {
  const type = item.mediaType === "video" ? "Video" : "Photo";
  switch (item.status) {
    case "compressing": return `Compressing ${type.toLowerCase()}…`;
    case "uploading": return `Uploading… ${Math.round(item.progress * 100)}%`;
    case "done": return type;
    case "error": return `${type} — failed`;
    default: return type;
  }
}
