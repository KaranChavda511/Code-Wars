import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { describeTier } from '../../utils/tiers.js';
import VoiceAssistant from '../Gemini/VoiceAssistant.jsx';
import { usePalette } from '../CommandPalette/PaletteContext.jsx';
import Avatar from '../ui/avatar.jsx';
import { TierBadge } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu.jsx';
import { KeyCombo } from '../ui/kbd.jsx';
import Skeleton from '../ui/skeleton.jsx';
import Tooltip from '../ui/tooltip.jsx';
import Icon from './Icon.jsx';
import NumberTicker from './NumberTicker.jsx';
import { useLogout } from './NavigationGuard.jsx';
import './HudBar.css';

const TABS = [
  { to: '/multiplayer', label: 'Play', icon: 'swords', live: true },
  { to: '/challenges', label: 'Practice', icon: 'target' },
  { to: '/leaderboard', label: 'Ladder', icon: 'trophy' },
  { to: '/profile', label: 'Profile', icon: 'user', auth: true },
];

const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <Tooltip content={`Switch to ${next} theme`}>
      <Button variant="ghost" iconOnly icon={theme === 'dark' ? 'sun' : 'moon'} aria-label={`Switch to ${next} theme`} onClick={toggleTheme} />
    </Tooltip>
  );
};

const PowerUps = ({ count }) => (
  <div className="hud-pu" role="group" aria-label={`Power-ups: ${count} left`}>
    <Tooltip content="Extra time: +30 s on the round timer. Uses 1 power-up.">
      <span className="hud-pu-slot" tabIndex={0} aria-label="Extra time power-up">
        <Icon name="timer" />
      </span>
    </Tooltip>
    <Tooltip content="Skip: swap to a random other challenge. Uses 1 power-up.">
      <span className="hud-pu-slot" tabIndex={0} aria-label="Skip power-up">
        <Icon name="skip" />
      </span>
    </Tooltip>
    <span className="hud-pu-lbl">
      <b className="tabular">{count}</b>
      <span>power-ups</span>
    </span>
  </div>
);

const AccountMenu = ({ user }) => {
  const navigate = useNavigate();
  const requestLogout = useLogout();
  const { theme, toggleTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="hud-avatar" aria-label={`Account menu for ${user.username}`}>
          <Avatar name={user.username} size={44} me />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8}>
        <DropdownMenuLabel>
          Signed in as
          <strong>{user.username}</strong>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/profile')}>
          <Icon name="user" />
          Profile and stats
        </DropdownMenuItem>
        {user.role === 'admin' && (
          <DropdownMenuItem onSelect={() => navigate('/admin')}>
            <Icon name="shield" />
            Admin
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={(e) => {
            // Keep the menu open so the change is visible where it was made.
            e.preventDefault();
            toggleTheme();
          }}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          {theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem tone="danger" onSelect={() => requestLogout()}>
          <Icon name="logout" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/**
 * The Arena HUD: logo (to the Battle hub), main tabs, the palette search pill, and your
 * power-ups, score, rank + tier and account menu. Signed out, it offers Log in / Sign up.
 * @param {{ openRooms?: number | null }} props
 */
const HudBar = ({ openRooms = null }) => {
  const { user, isLoading } = useAuth();
  const { openPalette } = usePalette();

  return (
    <header className="hud">
      <Link to="/" className="hud-logo" aria-label="CDB, Battle hub">
        <span className="hud-logo-mark" aria-hidden="true">
          <Icon name="bug" />
        </span>
        <span className="hud-logo-word">CDB</span>
      </Link>

      <nav className="ui-seg hud-tabs" aria-label="Main">
        {TABS.filter((t) => !t.auth || user).map((t) => (
          <NavLink key={t.to} to={t.to} className="ui-seg-item hud-tab" title={t.label}>
            <Icon name={t.icon} />
            <span className="hud-tab-label">{t.label}</span>
            {t.live && user && openRooms !== null && (
              <span className="ui-count" data-live="true" aria-label={`${openRooms} ${openRooms === 1 ? 'room' : 'rooms'} waiting`}>
                {openRooms}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <button type="button" className="hud-search" onClick={openPalette} aria-label="Search, open the command palette" aria-haspopup="dialog">
        <Icon name="search" />
        <span className="hud-search-lbl">Search</span>
        <KeyCombo keys={['mod', 'K']} />
      </button>

      <div className="hud-right">
        {isLoading ? (
          <div className="hud-pending" aria-hidden="true">
            <Skeleton width={120} height={44} radius={14} />
            <Skeleton width={64} height={30} />
            <Skeleton width={44} height={44} radius={13} />
          </div>
        ) : user ? (
          <>
            {/* The assistant calls an authenticated API, so it is offered to signed-in users only. */}
            <VoiceAssistant />
            <PowerUps count={user.powerUps ?? 0} />
            <div className="hud-score">
              <b>
                <NumberTicker value={user.score ?? 0} />
              </b>
              <span>points</span>
            </div>
            {user.tier && (
              <Tooltip content={describeTier(user.tier, user.rank)}>
                <TierBadge
                  tier={user.tier}
                  rank={user.rank}
                  variant="badge"
                  tabIndex={0}
                  role="img"
                  aria-label={describeTier(user.tier, user.rank)}
                />
              </Tooltip>
            )}
            <ThemeToggle />
            <AccountMenu user={user} />
          </>
        ) : (
          <>
            <ThemeToggle />
            <Button as={NavLink} to="/login" variant="ghost" size="md">
              Log in
            </Button>
            <Button as={NavLink} to="/signup" variant="primary" size="md">
              Sign up
            </Button>
          </>
        )}
      </div>
    </header>
  );
};

export default HudBar;
