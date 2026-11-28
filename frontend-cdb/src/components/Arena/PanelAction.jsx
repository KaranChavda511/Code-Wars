import { Link } from 'react-router-dom';
import Button from '../ui/button.jsx';
import './arena.css';

/**
 * The one panel-header action: a small ghost button with a trailing chevron. Pass `to` for a
 * link, or `onClick` for an in-page action.
 * @param {{ to?: string, onClick?: () => void, children: any, icon?: string, [key: string]: any }} props
 */
const PanelAction = ({ to = undefined, onClick = undefined, children, icon = 'chevronRight', ...props }) =>
  to ? (
    <Button as={Link} to={to} variant="ghost" size="sm" iconRight={icon} className="panel-action" {...props}>
      {children}
    </Button>
  ) : (
    <Button variant="ghost" size="sm" iconRight={icon} className="panel-action" onClick={onClick} {...props}>
      {children}
    </Button>
  );

export default PanelAction;
