import { Component } from 'react';
import { toast } from 'sonner';
import PageState from './PageState.jsx';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
    toast.error('Something went wrong', { description: 'This part of the page failed to load. Try again.' });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="page">
          <PageState
            icon="alert"
            tone="error"
            title="Something went wrong"
            actions={
              <>
                <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                  Reload page
                </button>
                <a href="/" className="btn btn-secondary">
                  Go home
                </a>
              </>
            }
          >
            This page hit an unexpected error. Reloading usually fixes it.
          </PageState>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
