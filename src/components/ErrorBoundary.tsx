import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: '40px',
          backgroundColor: '#fff1f2',
          color: '#be123c',
          fontFamily: 'monospace',
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          overflow: 'auto'
        }}>
          <h1 style={{ margin: 0, fontSize: '24px' }}>⚠️ Schesio Runtime Error</h1>
          <p style={{ fontWeight: 'bold' }}>{this.state.error?.message}</p>
          <div style={{
            backgroundColor: '#ffffff',
            padding: '20px',
            borderRadius: '4px',
            border: '1px solid #fecdd3',
            fontSize: '12px',
            lineHeight: '1.5',
            whiteSpace: 'pre-wrap'
          }}>
            {this.state.error?.stack}
          </div>
          {this.state.errorInfo && (
            <div style={{
              backgroundColor: '#f8fafc',
              padding: '20px',
              borderRadius: '4px',
              fontSize: '11px',
              color: '#475569'
            }}>
              <strong>Component Stack:</strong>
              <pre>{this.state.errorInfo.componentStack}</pre>
            </div>
          )}
          <button 
            onClick={() => window.location.reload()}
            style={{
              width: 'fit-content',
              padding: '10px 20px',
              backgroundColor: '#be123c',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
