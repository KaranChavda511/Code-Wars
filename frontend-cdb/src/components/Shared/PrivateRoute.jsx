import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import LoadingSpinner from './LoadingSpinner.jsx';

/**
 * Signed-in (or admin) pages. Signed out, it opens the login modal over the Battle hub and
 * remembers the page, so a successful sign-in continues there.
 */
const PrivateRoute = ({ adminOnly = false }) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <LoadingSpinner label="Checking your session…" />;
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}`, backgroundLocation: null }}
      />
    );
  }
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;

  return <Outlet />;
};

export default PrivateRoute;
