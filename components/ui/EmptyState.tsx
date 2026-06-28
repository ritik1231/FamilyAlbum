import { Text, View } from "react-native";
import { Button } from "@/components/ui/Button";

interface EmptyStateProps {
  title: string;
  subtitle?: string;
  icon?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, subtitle, icon, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View className="flex-1 items-center justify-center px-8">
      {icon ? <Text className="text-6xl mb-4">{icon}</Text> : null}
      <Text className="text-xl font-semibold text-gray-900 text-center">{title}</Text>
      {subtitle ? (
        <Text className="mt-2 text-sm text-gray-500 text-center">{subtitle}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <View className="mt-6">
          <Button label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}
