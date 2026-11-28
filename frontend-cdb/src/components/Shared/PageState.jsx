import Icon from './Icon.jsx';
import Illustration from './Illustration.jsx';

/**
 * Empty / error / info block: a small spot illustration (or icon), a title, one line of help,
 * and the action that gets the person moving again. Errors default to the error illustration.
 * @param {{ icon?: string, illustration?: 'empty' | 'error' | 'notFound' | 'podium' | null, title: string, children?: any, actions?: any, tone?: 'default' | 'error', compact?: boolean, className?: string }} props
 */
const PageState = ({
  icon = 'info',
  illustration = undefined,
  title,
  children = null,
  actions = null,
  tone = 'default',
  compact = false,
  className = '',
}) => {
  const art = illustration === undefined ? (tone === 'error' ? 'error' : null) : illustration;
  return (
    <div className={`state${compact ? ' state-compact' : ''} ${className}`} role={tone === 'error' ? 'alert' : undefined}>
      {art ? (
        <Illustration name={art} size={compact ? 96 : 128} />
      ) : (
        <span className={`state-icon${tone === 'error' ? ' is-error' : ''}`}>
          <Icon name={icon} />
        </span>
      )}
      <h2 className="state-title">{title}</h2>
      {children && <p className="state-body">{children}</p>}
      {actions && <div className="state-actions">{actions}</div>}
    </div>
  );
};

export default PageState;
