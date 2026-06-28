import { Image, Text, View } from "react-native";

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_MAP: Record<AvatarSize, { outer: string; text: string }> = {
  sm: { outer: 'w-8 h-8 rounded-full', text: 'text-xs' },
  md: { outer: 'w-10 h-10 rounded-full', text: 'text-sm' },
  lg: { outer: 'w-14 h-14 rounded-full', text: 'text-lg' },
  xl: { outer: 'w-20 h-20 rounded-full', text: 'text-2xl' },
};

const BG_PALETTE = [
  'bg-rose-400', 'bg-orange-400', 'bg-amber-400',
  'bg-lime-500', 'bg-emerald-400', 'bg-teal-400',
  'bg-cyan-400', 'bg-sky-400', 'bg-violet-400', 'bg-pink-400',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return (parts[0][0] ?? '?').toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function pickBg(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return BG_PALETTE[Math.abs(h) % BG_PALETTE.length];
}

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: AvatarSize;
}

export function Avatar({ name, uri, size = 'md' }: AvatarProps) {
  const { outer, text } = SIZE_MAP[size];

  if (uri) {
    return (
      <View className={`${outer} overflow-hidden`}>
        <Image source={{ uri }} className="w-full h-full" />
      </View>
    );
  }

  return (
    <View className={`${outer} ${pickBg(name)} items-center justify-center`}>
      <Text className={`${text} text-white font-semibold`}>{getInitials(name)}</Text>
    </View>
  );
}
