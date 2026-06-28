import * as Sentry from "@sentry/react-native";

export function initSentry() {
  if (!process.env.EXPO_PUBLIC_SENTRY_DSN) return;
  Sentry.init({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    tracesSampleRate: 0.2,
  });
}

export function captureError(
  error: unknown,
  context?: Record<string, unknown>
) {
  console.error(error);
  Sentry.captureException(error, { extra: context });
}
