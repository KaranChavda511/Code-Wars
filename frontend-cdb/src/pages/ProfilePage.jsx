import { useEffect, useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useUrlState from '../hooks/useUrlState.js';
import { useUserHistoryQuery, useUserStatsQuery } from '../hooks/queries.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import PlayerCard from '../components/Profile/PlayerCard.jsx';
import { ActivityCalendar, DifficultyGauges, ScoreProgression, SkillRadar } from '../components/Profile/ProfileCharts.jsx';
import ProfileForm from '../components/Profile/ProfileForm.jsx';
import '../components/Profile/Profile.css';

const SECTIONS = /** @type {const} */ (['', 'skills', 'difficulty', 'progress', 'activity', 'account']);

/**
 * Profile (/profile, signed in): the player card, four charts from your history and the account
 * form. ?section=skills|difficulty|progress|activity|account scrolls to that panel (account also
 * focuses the form). /profile/edit is the old address of the form.
 */
const ProfilePage = () => {
  useDocumentTitle('Profile - CDB');
  const { user } = useAuth();
  const { pathname } = useLocation();
  const userId = user ? String(user.id ?? user._id) : null;
  const stats = useUserStatsQuery(userId);
  const history = useUserHistoryQuery(userId);
  const [section, setSection] = useUrlState('section', '', { allowed: SECTIONS });
  const formRef = useRef(/** @type {{ focus: () => void } | null} */ (null));
  const totalChallenges = (history.data?.byDifficulty ?? []).reduce((a, d) => a + (d.total ?? 0), 0);

  // Deep link or the Edit button: bring the section into view (and focus the form).
  useEffect(() => {
    if (!section) return undefined;
    const frame = requestAnimationFrame(() => {
      document.getElementById(section)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      if (section === 'account') formRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [section]);

  if (!user) return <Navigate to="/login" />;
  if (pathname.replace(/\/+$/, '') === '/profile/edit') return <Navigate to="/profile?section=account" replace />;
  if (pathname.replace(/\/+$/, '') !== '/profile') return <Navigate to="/profile" replace />;

  return (
    <div className="profile">
      <PlayerCard
        user={user}
        stats={stats.data ?? null}
        history={history.data ?? null}
        totalChallenges={totalChallenges}
        onEdit={() => {
          if (section === 'account') {
            document.getElementById('account')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
            formRef.current?.focus();
          } else setSection('account', { history: 'push' });
        }}
      />
      <SkillRadar history={history.data} />
      <DifficultyGauges history={history.data} />
      <ScoreProgression history={history.data} score={user.score ?? 0} />
      <ActivityCalendar history={history.data} />
      <ProfileForm ref={formRef} />
    </div>
  );
};

export default ProfilePage;
