import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import useScrollMemory from '../../hooks/useScrollMemory.js';
import { readScroll, scrollStorageKey } from '../../utils/scrollMemory.js';
import PanelAction from '../Arena/PanelAction.jsx';
import Avatar from '../ui/avatar.jsx';
import { Chip, TierBadge } from '../ui/badge.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { ErrorState } from '../ui/states.jsx';

const SCROLL_KEY = 'ladder-table';

const savedScroll = (locationKey) => {
  try {
    return readScroll(window.sessionStorage, scrollStorageKey(locationKey, SCROLL_KEY));
  } catch {
    return null;
  }
};

/**
 * Every player, best first: rank (ties share it), player, tier, solved, accuracy, score. The
 * header sticks inside the panel's own scroll area, which keeps its position on Back. Your row
 * is violet; the selected row is outlined; `focusId` (from ?player=) is scrolled to and flashed.
 * @param {{ rows: any[], myId?: string | null, selectedId?: string | null, focusId?: string | null, tierLevels: Map<string, number>, onPick: (row: any) => void, loading?: boolean, error?: string | null, onRetry?: () => void }} props
 */
const LadderTable = ({ rows, myId = null, selectedId = null, focusId = null, tierLevels, onPick, loading = false, error = null, onRetry = undefined }) => {
  const { key: locationKey } = useLocation();
  const scrollRef = useScrollMemory(SCROLL_KEY, { ready: rows.length > 0 });
  const boxRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const setBox = (el) => {
    boxRef.current = el;
    scrollRef(el);
  };

  // A deep link to a player (?player=): bring the row into view, unless Back restores a position.
  useEffect(() => {
    if (!focusId || !rows.length || savedScroll(locationKey)) return undefined;
    const frame = requestAnimationFrame(() => {
      const row = boxRef.current?.querySelector(`[data-row-id="${CSS.escape(String(focusId))}"]`);
      row?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusId, rows.length, locationKey]);

  const scrollToMe = () => {
    const row = boxRef.current?.querySelector(`[data-row-id="${CSS.escape(String(myId))}"]`);
    row?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  return (
    <Panel className="lad-table-panel" aria-labelledby="lad-table-title">
      <PanelHeader
        id="lad-table-title"
        title="All players"
        subtitle={rows.length ? `${rows.length} players · ties share a rank` : null}
        actions={myId && rows.some((r) => String(r._id) === String(myId)) ? <PanelAction onClick={scrollToMe}>Find me</PanelAction> : null}
      />
      {error ? (
        <ErrorState compact title="The ladder did not load" description={error} onRetry={onRetry} />
      ) : (
        <div className="lad-table-scroll" ref={setBox} tabIndex={-1}>
          <table className="lad-table">
            <thead>
              <tr>
                <th className="lad-c-rank" scope="col">
                  Rank
                </th>
                <th scope="col">Player</th>
                <th scope="col">Tier</th>
                <th className="lad-num" scope="col">
                  Solved
                </th>
                <th className="lad-num" scope="col">
                  Accuracy
                </th>
                <th className="lad-num" scope="col">
                  Score
                </th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 8 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      <td colSpan={6}>
                        <Skeleton height={20} />
                      </td>
                    </tr>
                  ))
                : rows.map((r) => {
                    const id = String(r._id);
                    const mine = id === String(myId);
                    return (
                      <tr
                        key={id}
                        data-row-id={id}
                        data-me={mine || undefined}
                        data-selected={id === String(selectedId) || undefined}
                        data-flash={id === String(focusId) || undefined}
                        tabIndex={0}
                        aria-label={`${mine ? 'You' : r.username}, rank ${r.rank}, ${r.score} points. Open details`}
                        onClick={() => onPick(r)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onPick(r);
                          }
                        }}
                      >
                        <td className="lad-c-rank tabular">{r.rank}</td>
                        <td>
                          <span className="lad-player">
                            <Avatar name={r.username} size={30} me={mine} />
                            <span className="lad-player-name">{r.username}</span>
                            {mine && (
                              <Chip tone="live" size="sm">
                                You
                              </Chip>
                            )}
                          </span>
                        </td>
                        <td>
                          <TierBadge tier={{ name: r.tier, level: tierLevels.get(r.tier) ?? 0 }} variant="chip" />
                        </td>
                        <td className="lad-num tabular">{r.solved ?? 0}</td>
                        <td className="lad-num tabular">{r.accuracy ?? 0}%</td>
                        <td className="lad-num lad-c-score tabular">{r.score ?? 0}</td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
};

export default LadderTable;
