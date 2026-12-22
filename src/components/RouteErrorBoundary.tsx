import React from 'react';
import { ErrorState } from './ui/StateViews';

interface State {
  hasError: boolean;
  errorMessage: string | null;
}

export class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, errorMessage: null };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || null,
    };
  }

  componentDidCatch(error: Error) {
    // Keep visible in dev/production diagnostics without exposing secrets
    if (import.meta.env.DEV) {
      console.error('RouteErrorBoundary caught:', error);
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto px-4 py-12">
          <ErrorState
            as="h2"
            message={this.state.errorMessage ?? undefined}
            onRetry={this.handleRetry}
          />
        </div>
      );
    }
    return this.props.children;
  }
}
