import { Route, Routes } from 'react-router-dom';
import PrivateRoute from './components/Shared/PrivateRoute.jsx';
import Home from './pages/Home.jsx';
import ChallengePage from './pages/ChallengePage.jsx';
import MultiplayerPage from './pages/MultiplayerPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AllChallengeList from './components/Challenges/AllChallengeList.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

/**
 * The pages, matched against `location`. AppShell passes the background location while an auth
 * modal (/login, /signup) is open, so the page underneath stays rendered. /login and /signup
 * themselves are not pages: AppShell renders them as the AuthModal.
 * @param {{ location: any }} props
 */
const AppRoutes = ({ location }) => (
  <Routes location={location}>
    {/* Public */}
    <Route index element={<Home />} />
    <Route path="challenges" element={<AllChallengeList />} />
    <Route path="challenges/:id" element={<ChallengePage />} />
    <Route path="leaderboard" element={<LeaderboardPage />} />

    {/* Signed in (signed out: the login modal, then on to the page) */}
    <Route element={<PrivateRoute />}>
      <Route path="profile/*" element={<ProfilePage />} />
      <Route path="multiplayer/*" element={<MultiplayerPage />} />
    </Route>

    {/* Admin */}
    <Route element={<PrivateRoute adminOnly />}>
      <Route path="admin/*" element={<AdminPage />} />
    </Route>

    {/* 404 */}
    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);

export default AppRoutes;
