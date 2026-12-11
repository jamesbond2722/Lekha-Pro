import React from 'react';
import { ErrorFallback } from './ErrorFallback';

export interface ErrorBoundaryProps {
  scope: 'app' | 'tab';
  screenTitle?: string;
  resetKey?: string;
  onReset?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  componentStack: string;
}

/**
 * Phase 1B Safety Net (F4.1):
 * Isolates rendering errors at either the root application boundary or an
 * individual workspace tab so a broken screen never blanks the entire window.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      componentStack: '',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected screen error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    this.setState({
      errorMessage: error?.message || 'Unexpected screen error',
      componentStack: info?.componentStack || '',
    });
    console.error(`[ErrorBoundary:${this.props.scope}]`, error, info?.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '', componentStack: '' });
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '', componentStack: '' });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          scope={this.props.scope}
          screenTitle={this.props.screenTitle}
          errorMessage={this.state.errorMessage}
          componentStack={this.state.componentStack}
          onGoBack={this.handleReset}
        />
      );
    }
    return this.props.children;
  }
}
