import Icon from '../Shared/Icon.jsx';
import Button from './button.jsx';
import './primitives.css';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/**
 * Nothing to show yet: icon tile, title, one line of help, and the action that moves the person on.
 * @param {{ icon?: string, title: any, description?: any, action?: any, compact?: boolean, className?: string }} props
 */
export const EmptyState = ({ icon = 'info', title, description = null, action = null, compact = false, className = '' }) => (
  <div className={cx('ui-state', className)} data-compact={compact || undefined}>
    <span className="ui-state-icon">
      <Icon name={icon} />
    </span>
    <h3 className="ui-state-title">{title}</h3>
    {description && <p className="ui-state-body">{description}</p>}
    {action && <div className="ui-state-actions">{action}</div>}
  </div>
);

/**
 * A load failed: says what failed and offers a retry. Announced to screen readers (role=alert).
 * @param {{ title?: any, description?: any, onRetry?: () => void, retryLabel?: string, retrying?: boolean, compact?: boolean, className?: string }} props
 */
export const ErrorState = ({
  title = 'Could not load this',
  description = 'Check your connection and try again.',
  onRetry = undefined,
  retryLabel = 'Try again',
  retrying = false,
  compact = false,
  className = '',
}) => (
  <div className={cx('ui-state', className)} data-tone="error" data-compact={compact || undefined} role="alert">
    <span className="ui-state-icon">
      <Icon name="alert" />
    </span>
    <h3 className="ui-state-title">{title}</h3>
    {description && <p className="ui-state-body">{description}</p>}
    {onRetry && (
      <div className="ui-state-actions">
        <Button size="md" icon="refresh" loading={retrying} onClick={onRetry}>
          {retryLabel}
        </Button>
      </div>
    )}
  </div>
);
