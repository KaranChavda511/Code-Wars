import { useMemo } from 'react';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useLeaderboard from '../hooks/useLeaderboard.js';
import useUrlState, { useSetUrlParams } from '../hooks/useUrlState.js';
import { useTiersQuery } from '../hooks/queries.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import ComparePane from '../components/Ladder/ComparePane.jsx';
import LadderTable from '../components/Ladder/LadderTable.jsx';
import MyPosition from '../components/Ladder/MyPosition.jsx';
import Podium from '../components/Ladder/Podium.jsx';
import ScoreSpread from '../components/Ladder/ScoreSpread.jsx';
import '../components/Ladder/Ladder.css';

const VIEWS = /** @type {const} */ (['podium', 'race']);

/**
 * Ladder (/leaderboard). URL state: ?view=podium|race, ?player=<username> (scroll to, flash and
 * open that player), ?compare=<id> (the player open in the compare pane). Opening a player pushes
 * a history entry, so Back closes it; the table keeps its scroll position.
 */
const LeaderboardPage = () => {
  useDocumentTitle('Ladder - CDB');
  const { user } = useAuth();
  const board = useLeaderboard();
  const tiers = useTiersQuery();
  const [view, setView] = useUrlState('view', 'podium', { allowed: VIEWS });
  const [player] = useUrlState('player', '');
  const [compare] = useUrlState('compare', '');
  const setParams = useSetUrlParams({ player: '', compare: '' });
  const myId = user ? String(user.id ?? user._id) : null;
  const rows = board.rows;

  const tierLevels = useMemo(() => new Map((tiers.data ?? []).map((t) => [t.name, t.level])), [tiers.data]);
  const focusRow = useMemo(
    () => (player ? (rows.find((r) => r.username.toLowerCase() === player.toLowerCase()) ?? null) : null),
    [rows, player]
  );
  const compareId = compare.split(',')[0] || '';
  const target = useMemo(
    () => (compareId ? (rows.find((r) => String(r._id) === compareId) ?? null) : focusRow),
    [rows, compareId, focusRow]
  );
  const myRow = useMemo(() => rows.find((r) => String(r._id) === myId) ?? null, [rows, myId]);

  const pick = (row) => {
    if (target && String(target._id) === String(row._id)) return;
    setParams({ compare: String(row._id), player: '' }, { history: 'push' });
  };
  const close = () => setParams({ compare: '', player: '' });

  return (
    <div className="ladder">
      <Podium
        rows={rows}
        total={rows.length}
        view={view}
        onView={setView}
        onPick={pick}
        myId={myId}
        loading={board.isLoading}
      />
      <ScoreSpread rows={rows} myScore={user ? (user.score ?? 0) : null} loading={board.isLoading} />
      <MyPosition user={user} rows={rows} />
      <LadderTable
        rows={rows}
        myId={myId}
        selectedId={target?._id ?? null}
        focusId={focusRow?._id ?? null}
        tierLevels={tierLevels}
        onPick={pick}
        loading={board.isLoading}
        error={board.error}
        onRetry={board.reload}
      />
      <ComparePane target={target} me={user} myRow={myRow} rows={rows} tiers={tiers.data ?? []} onClose={close} />
    </div>
  );
};

export default LeaderboardPage;
