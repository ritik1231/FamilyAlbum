import PostHog from "posthog-react-native";

const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;

export const posthog = key
  ? new PostHog(key, { host: "https://us.i.posthog.com" })
  : null;

export function track(event: string, props?: Record<string, string | number | boolean | null>) {
  posthog?.capture(event, props);
}
