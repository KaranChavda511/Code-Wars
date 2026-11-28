import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import ActivityPanel from '../components/Hub/ActivityPanel.jsx';
import LadderSpot from '../components/Hub/LadderSpot.jsx';
import LiveRooms from '../components/Hub/LiveRooms.jsx';
import RecentBattles from '../components/Hub/RecentBattles.jsx';
import RecommendedRail from '../components/Hub/RecommendedRail.jsx';
import SignedOutHub from '../components/Hub/SignedOutHub.jsx';
import '../components/Hub/Hub.css';

/**
 * Battle hub (/). Signed in: live rooms lead, then what to solve next and the arena's activity;
 * the right column holds your ladder spot and recent battles. Both columns end on one edge.
 * Signed out: a compact pitch with real numbers.
 */
const Home = () => {
  useDocumentTitle('Battle hub - CDB');
  const { user } = useAuth();

  if (!user) return <SignedOutHub />;
  const userId = user.id ?? user._id;

  return (
    <div className="hub">
      <div className="hub-main">
        <LiveRooms user={user} />
        <RecommendedRail userId={userId} />
        <ActivityPanel className="hub-grow" />
      </div>
      <aside className="hub-side" aria-label="You on the ladder">
        <LadderSpot user={user} />
        <RecentBattles username={user.username} className="hub-grow" />
      </aside>
    </div>
  );
};

export default Home;
