import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { MotionConfig, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useSocket } from '../../contexts/SocketContext.jsx';
import { queryKeys, useOpenRoomsQuery } from '../../hooks/queries.js';
import AppRoutes from '../../AppRoutes.jsx';
import { lastPageLocation, rememberPageLocation, resolveAuthBackground } from '../../utils/authModal.js';
import { releaseStuckScrollLock } from '../../utils/scrollLock.js';
import AuthModal from '../Auth/AuthModal.jsx';
import CommandPalette from '../CommandPalette/CommandPalette.jsx';
import { PaletteProvider } from '../CommandPalette/PaletteContext.jsx';
import { ConfirmProvider } from '../ui/confirm.jsx';
import { Toaster } from '../ui/sonner.jsx';
import { TooltipProvider } from '../ui/tooltip.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';
import HudBar from './HudBar.jsx';
import { NavigationGuardProvider } from './NavigationGuard.jsx';
import './AppShell.css';

/**
 * Keeps the HUD's rank and tier current: re-reads /users/me when the score changes (a solve)
 * and when the server broadcasts a leaderboard change (someone else moved past you).
 */
const useLiveRank = () => {
  const { user, refreshUser } = useAuth();
  const socket = useSocket();
  const queryClient = useQueryClient();
  const score = user?.score;
  const signedIn = Boolean(user);
  const lastScore = useRef(score);

  useEffect(() => {
    if (!signedIn || score === lastScore.current) return;
    lastScore.current = score;
    refreshUser();
  }, [signedIn, score, refreshUser]);

  useEffect(() => {
    if (!socket) return undefined;
    let timer = 0;
    const onBoard = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        refreshUser();
        queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard });
      }, 800);
    };
    socket.on('leaderboardUpdate', onBoard);
    return () => {
      window.clearTimeout(timer);
      socket.off('leaderboardUpdate', onBoard);
    };
  }, [socket, refreshUser, queryClient]);
};

/**
 * The app frame: the Arena HUD, the page (AppRoutes), the auth modal, the command palette,
 * confirm dialogs, leave guards and toasts. Providers mounted here: ConfirmProvider (useConfirm), NavigationGuardProvider
 * (useLeaveGuard, useActiveBattle, useLogout), PaletteProvider (usePalette, usePaletteActions).
 */
const AppShell = () => {
  const location = useLocation();
  const { user } = useAuth();
  // /login and /signup are modals over a background page (the one you came from, or the hub).
  const { mode: authMode, background } = resolveAuthBackground(location, lastPageLocation());
  const { pathname } = background;
  // The first screen appears as-is; later route changes get a short fade-in.
  const [firstPath] = useState(pathname);

  useEffect(() => {
    rememberPageLocation(location);
  }, [location]);

  // Safety net: after every navigation, clear a scroll lock no open dialog owns any more.
  useEffect(() => {
    const timer = window.setTimeout(() => releaseStuckScrollLock(), 450);
    return () => window.clearTimeout(timer);
  }, [location.key]);
  const { data: rooms } = useOpenRoomsQuery(Boolean(user));
  const openRooms = user && rooms ? rooms.length : null;
  useLiveRank();

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <ConfirmProvider>
          <NavigationGuardProvider>
            <PaletteProvider>
              <div className="app-shell">
                <a href="#main" className="skip-link">
                  Skip to content
                </a>
                <HudBar openRooms={openRooms} />
                <main id="main" className="main-content">
                  {/* Keyed by path so navigating away from a crashed page recovers. */}
                  <ErrorBoundary key={pathname}>
                    <motion.div
                      className="route-view"
                      initial={pathname === firstPath ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <AppRoutes location={background} />
                    </motion.div>
                  </ErrorBoundary>
                </main>
                {authMode && <AuthModal mode={authMode} background={background} />}
                <CommandPalette openRooms={openRooms} />
                <Toaster />
              </div>
            </PaletteProvider>
          </NavigationGuardProvider>
        </ConfirmProvider>
      </TooltipProvider>
    </MotionConfig>
  );
};

export default AppShell;
