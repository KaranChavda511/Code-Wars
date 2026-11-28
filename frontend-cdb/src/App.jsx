import { Outlet, ScrollRestoration } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext.jsx';
import { SocketProvider } from './contexts/SocketContext.jsx';
import { ChallengeProvider } from './contexts/ChallengeContext.jsx';
import { scrollKeyFor } from './utils/authModal.js';

/**
 * Root route element: the data providers that need the router (AuthProvider navigates on
 * logout) and window scroll restoration: back/forward restores the position, a new navigation
 * starts at the top. An auth modal shares its background page's scroll key, so opening it
 * never moves the page underneath.
 */
function App() {
  return (
    <AuthProvider>
      <ChallengeProvider>
        <SocketProvider>
          <ScrollRestoration getKey={scrollKeyFor} />
          <Outlet />
        </SocketProvider>
      </ChallengeProvider>
    </AuthProvider>
  );
}

export default App;
