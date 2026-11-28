import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { ToastIcon } from '../components/ui/sonner.jsx';
import { fetchMe, queryKeys } from '../hooks/queries.js';
import { SESSION_EXPIRED_EVENT, clearToken, getToken, setToken } from '../services/session.js';

const AuthContext = createContext(null);

/**
 * The signed-in user, held in the shared query cache under ['me'] (GET /users/me: score, rank,
 * tier, power-ups). It refreshes in the background (window focus, refreshUser) without a
 * loading state, so the HUD never flashes.
 */
export const AuthProvider = ({ children }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [hasToken, setHasToken] = useState(() => Boolean(getToken()));

  const me = useQuery({
    queryKey: queryKeys.me,
    queryFn: fetchMe,
    enabled: hasToken,
    staleTime: 60_000,
    placeholderData: undefined,
  });

  // A rejected token is cleared by the API interceptor (which fires this event); any other
  // failure (server down) keeps it, so the session survives a backend restart.
  useEffect(() => {
    const onExpired = () => {
      setHasToken(false);
      queryClient.removeQueries({ queryKey: queryKeys.me });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [queryClient]);

  /** Re-reads /users/me and returns it (null on failure). Never throws. */
  const refreshUser = useCallback(async () => {
    if (!getToken()) return null;
    try {
      return await queryClient.fetchQuery({ queryKey: queryKeys.me, queryFn: fetchMe, staleTime: 0 });
    } catch {
      return null;
    }
  }, [queryClient]);

  const login = useCallback(
    (token, userData) => {
      setToken(token);
      setHasToken(true);
      queryClient.setQueryData(queryKeys.me, userData);
      // The login response has no rank / tier; fetch the full profile for the HUD.
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
    [queryClient]
  );

  const logout = useCallback(() => {
    clearToken();
    setHasToken(false);
    queryClient.removeQueries({ queryKey: queryKeys.me });
    // The login modal over the Battle hub.
    navigate('/login', { state: { backgroundLocation: null } });
    toast('Logged out', { icon: <ToastIcon icon={LogOut} /> });
  }, [navigate, queryClient]);

  const updateUser = useCallback(
    (updatedUser) => {
      queryClient.setQueryData(queryKeys.me, (/** @type {any} */ prev) => ({ ...(prev ?? {}), ...updatedUser }));
    },
    [queryClient]
  );

  const user = hasToken ? (me.data ?? null) : null;
  // Only "loading" while a stored token is checked for the first time.
  const isLoading = hasToken && me.isPending && me.fetchStatus !== 'idle';

  const value = useMemo(
    () => ({ user, isLoading, login, logout, updateUser, refreshUser }),
    [user, isLoading, login, logout, updateUser, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
