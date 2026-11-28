import { createBrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import AppShell from './components/Shared/AppShell.jsx';

/**
 * A data router (createBrowserRouter), so pages can use useBlocker (useLeaveGuard) and window
 * scroll is restored by <ScrollRestoration> (in App). App provides auth / challenges / socket;
 * AppShell is the HUD frame and matches the pages (AppRoutes.jsx) against the current location,
 * or against the background location while the auth modal is open.
 */
export const router = createBrowserRouter([
  {
    element: <App />,
    children: [{ path: '*', element: <AppShell /> }],
  },
]);
