import type { ErrorInfo, ReactNode } from "react";
import { Component } from "react";
import { ScrollView } from "react-native";

import { captureAppIssue } from "../lib/sentry/mobile";
import { useTheme } from "../theme/ThemeProvider";
import { StateMessage } from "../design-system/Status";

type Props = {
  scope: string;
  title?: string;
  children: ReactNode;
};

type State = {
  error: Error | null;
};

/**
 * Production-safe fallback for thrown render errors. Reports to Sentry when DSN is configured.
 */
export class ScreenErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    captureAppIssue("render_boundary", error, {
      boundary: this.props.scope,
      componentStackPreview: typeof info.componentStack === "string" ? info.componentStack.slice(0, 800) : undefined,
    });
  }

  private retry = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (this.state.error) {
      return <Fallback title={this.props.title} onRetry={this.retry} />;
    }
    return this.props.children;
  }
}

function Fallback({ title, onRetry }: { title?: string; onRetry: () => void }) {
  const { c } = useTheme();
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }}>
      <StateMessage title={title ?? "This page did not open"} body="What you wrote is still kept on this phone. Try again, or go back and open it once more." action="Try again" onAction={onRetry} />
    </ScrollView>
  );
}
