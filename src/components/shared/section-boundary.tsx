'use client';

import { Component, Suspense, type ReactNode } from 'react';
import { ErrorState } from './error-state';

interface ErrorBoundaryProps {
  children: ReactNode;
  errorTitle?: string;
  errorMessage?: string;
  onRetry?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  resetKey: number;
}

class SectionErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, resetKey: 0 };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Isolated section failure: deliberately contained so sibling page sections keep rendering.
  }

  private handleRetry = () => {
    this.setState((prev) => ({ hasError: false, resetKey: prev.resetKey + 1 }));
    this.props.onRetry?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorState
          title={this.props.errorTitle ?? 'Section temporarily unavailable'}
          message={this.props.errorMessage ?? 'Please retry to reload this section.'}
          onRetry={this.handleRetry}
        />
      );
    }

    return <div key={this.state.resetKey}>{this.props.children}</div>;
  }
}

export interface SectionBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
  errorTitle?: string;
  errorMessage?: string;
  onRetry?: () => void;
}

/**
 * Wraps an async Server Component or client section with both ErrorBoundary and Suspense
 * so each page section streams independently and isolated errors never break the full page.
 */
export function SectionBoundary({
  children,
  fallback,
  errorTitle,
  errorMessage,
  onRetry,
}: SectionBoundaryProps) {
  return (
    <SectionErrorBoundary
      errorTitle={errorTitle}
      errorMessage={errorMessage}
      onRetry={onRetry}
    >
      <Suspense fallback={fallback}>{children}</Suspense>
    </SectionErrorBoundary>
  );
}
