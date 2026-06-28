import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { captureError } from '@/lib/sentry';

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    captureError(error, { componentStack: info.componentStack ?? '' });
  }

  reset = () => this.setState({ hasError: false, error: undefined });

  render() {
    if (this.state.hasError) {
      return (
        <View className="flex-1 bg-white items-center justify-center px-8">
          <Text className="text-6xl mb-5">😕</Text>
          <Text className="text-xl font-bold text-gray-900 text-center">Something went wrong</Text>
          <Text className="mt-2 text-sm text-gray-500 text-center leading-5">
            An unexpected error occurred. Your photos are safe — please try again.
          </Text>
          <Pressable
            onPress={this.reset}
            className="mt-8 bg-sky-600 rounded-xl px-8 py-3"
          >
            <Text className="text-white font-semibold text-base">Try Again</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}
