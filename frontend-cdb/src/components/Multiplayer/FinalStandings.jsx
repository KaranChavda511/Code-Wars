import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useChallenges } from '../../contexts/ChallengeContext.jsx';
import { getDifficulty } from '../../utils/challenge.js';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { Chip, DifficultyChip } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import { EmptyState } from '../ui/states.jsx';
import { formatRoundResults, getFinalStandings } from './gameState.js';

/**
 * A finished battle: the final standings (most rounds solved, then best places) and every round's
 * finishing order. Quick match is the one lime action.
 * @param {{ room: any, userId: string | null }} props
 */
const FinalStandings = ({ room, userId }) => {
  const { challenges } = useChallenges();
  const byId = useMemo(() => new Map(challenges.map((c) => [String(c._id), c])), [challenges]);
  const titles = useMemo(() => Object.fromEntries(challenges.map((c) => [String(c._id), c.title])), [challenges]);
  const standings = useMemo(() => getFinalStandings(room.results, room.players), [room.results, room.players]);
  const rounds = useMemo(() => formatRoundResults(room.results, room.players, titles), [room.results, room.players, titles]);
  const total = room.challenges?.length ?? rounds.length;
  const winner = standings[0]?.solved ? standings[0] : null;

  return (
    <div className="mp-room-page">
      <Panel className="mp-panel mp-final" aria-labelledby="mp-final-title">
        <header className="mp-lead-head">
          <div className="mp-lead-id">
            <span className="ui-kicker">Battle over</span>
            <h1 className="mp-display" id="mp-final-title" title={room.roomName}>
              {room.roomName}
            </h1>
            <p className="mp-meta">
              {winner ? (
                <>
                  <b>{winner.userId === userId ? 'You' : winner.username}</b> took it · {total} {total === 1 ? 'round' : 'rounds'}
                </>
              ) : (
                `Nobody solved a round · ${total} ${total === 1 ? 'round' : 'rounds'}`
              )}
            </p>
          </div>
          <div className="mp-lead-cta">
            <Button as={Link} to="/multiplayer" variant="secondary" size="lg" icon="arrowLeft">
              Lobby
            </Button>
            <Button as={Link} to="/multiplayer?intent=quick-match" variant="primary" size="lg" icon="bolt">
              Quick match
            </Button>
          </div>
        </header>
        <ol className="mp-standings" aria-label="Final standings">
          {standings.map((r, i) => {
            const isMe = r.userId === userId;
            return (
              <li key={r.userId} className="mp-standing" data-me={isMe || undefined} data-first={(i === 0 && r.solved > 0) || undefined}>
                <span className="mp-place tabular">{i + 1}</span>
                <Avatar name={r.username} size={40} me={isMe} />
                <div className="mp-standing-name">
                  <b title={r.username}>{isMe ? `${r.username} (you)` : r.username}</b>
                  <span>
                    {r.wins} {r.wins === 1 ? 'round' : 'rounds'} won
                  </span>
                </div>
                {r.left ? (
                  <Chip tone="neutral" size="sm" icon="logout">
                    Left
                  </Chip>
                ) : i === 0 && r.solved > 0 ? (
                  <Chip tone="ok" size="sm" icon="trophy">
                    Winner
                  </Chip>
                ) : (
                  <span />
                )}
                <span className="mp-standing-score tabular">
                  {r.solved}
                  <small>/{total} solved</small>
                </span>
              </li>
            );
          })}
        </ol>
      </Panel>

      <Panel className="mp-panel mp-rounds-panel" aria-labelledby="mp-rbr-title">
        <PanelHeader id="mp-rbr-title" title="Round by round" subtitle="Finishing order per round" />
        {rounds.length === 0 ? (
          <EmptyState compact icon="list" title="No rounds finished" />
        ) : (
          <ol className="mp-rbr">
            {rounds.map((round, i) => {
              const c = byId.get(round.challengeId);
              return (
                <li key={`${round.challengeId}-${i}`} className="mp-rbr-item">
                  <div className="mp-rbr-head">
                    <span className="mp-rn">R{i + 1}</span>
                    <span className="mp-rt" title={round.title}>
                      {round.title}
                    </span>
                    {c && <DifficultyChip difficulty={getDifficulty(c)} size="sm" />}
                  </div>
                  {round.rankings.length === 0 ? (
                    <span className="mp-rbr-none">No correct answer</span>
                  ) : (
                    <ol className="mp-rbr-ranks">
                      {round.rankings.map((r, place) => (
                        <li key={r.userId} data-me={r.userId === userId || undefined}>
                          <span className="mp-rbr-place tabular">{place + 1}</span>
                          {place === 0 && <Icon name="crown" />}
                          {r.userId === userId ? 'You' : r.username}
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Panel>
    </div>
  );
};

export default FinalStandings;
