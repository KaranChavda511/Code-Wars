import { useMemo } from 'react';
import { useRecentRoomsQuery } from '../../hooks/queries.js';
import { battleSummary, shortDay } from '../../utils/ladder.js';
import PanelAction from '../Arena/PanelAction.jsx';
import Icon from '../Shared/Icon.jsx';
import { Chip } from '../ui/badge.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { EmptyState } from '../ui/states.jsx';

const LIMIT = 12;

/**
 * The last finished battles with each round's winner (yours in lime). The list scrolls inside the
 * panel, so the panel can stretch to the column's bottom edge.
 * @param {{ username: string, className?: string }} props
 */
const RecentBattles = ({ username, className = '' }) => {
  const recent = useRecentRoomsQuery(LIMIT);
  const rooms = useMemo(() => recent.data ?? [], [recent.data]);
  const { played, roundsWon } = useMemo(() => battleSummary(rooms, username), [rooms, username]);

  return (
    <Panel className={`hub-battles ${className}`.trim()} aria-labelledby="hub-battles-title">
      <PanelHeader
        id="hub-battles-title"
        title="Recent battles"
        subtitle={rooms.length ? `You: ${played} played · ${roundsWon} ${roundsWon === 1 ? 'round' : 'rounds'} won` : null}
        actions={<PanelAction to="/multiplayer">Lobby</PanelAction>}
      />
      {recent.isPending && !recent.data ? (
        <div className="hub-battle-list" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={56} radius={10} />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <EmptyState compact icon="swords" title="No battles yet" />
      ) : (
        <ol className="hub-battle-list">
          {rooms.map((r) => {
            const mine = (r.players ?? []).includes(username);
            return (
              <li key={r.roomId} className="hub-battle">
                <div className="hub-battle-top">
                  <b title={r.roomName}>{r.roomName}</b>
                  {mine && (
                    <Chip tone="live" size="sm">
                      You played
                    </Chip>
                  )}
                  <span className="hub-battle-meta tabular" title={(r.players ?? []).join(', ')}>
                    <Icon name="users" />
                    {(r.players ?? []).length} · {shortDay(r.date)}
                  </span>
                </div>
                <div className="hub-wchips">
                  {(r.rounds ?? []).map((x, i) => (
                    <span
                      key={i}
                      className="hub-wchip"
                      data-me={x.winner === username || undefined}
                      data-none={!x.winner || undefined}
                      title={x.challenge}
                    >
                      <span className="hub-rn">R{i + 1}</span>
                      {x.winner ? (
                        <>
                          <Icon name="crown" />
                          {x.winner === username ? 'You' : x.winner}
                        </>
                      ) : (
                        'No winner'
                      )}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
};

export default RecentBattles;
