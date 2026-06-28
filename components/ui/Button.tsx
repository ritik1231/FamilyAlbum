import { ActivityIndicator, Pressable, Text } from "react-native";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost";
  loading?: boolean;
  disabled?: boolean;
}

const variantStyles = {
  primary: {
    container: "bg-brand-600 rounded-xl px-6 py-3",
    text: "text-white font-semibold text-base text-center",
  },
  secondary: {
    container: "border border-brand-600 rounded-xl px-6 py-3",
    text: "text-brand-600 font-semibold text-base text-center",
  },
  ghost: {
    container: "px-6 py-3",
    text: "text-brand-600 font-semibold text-base text-center",
  },
};

export function Button({ label, onPress, variant = "primary", loading = false, disabled = false }: ButtonProps) {
  const styles = variantStyles[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      className={`${styles.container} ${isDisabled ? "opacity-50" : ""}`}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? "#ffffff" : "#0284c7"} />
      ) : (
        <Text className={styles.text}>{label}</Text>
      )}
    </Pressable>
  );
}
