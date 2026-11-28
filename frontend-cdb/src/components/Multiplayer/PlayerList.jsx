import { AnimatePresence, motion } from 'motion/react';
import Icon from '../Shared/Icon.jsx';
import './PlayerList.css';

const STATUS = {
  solved: { label: 'Solved', icon: 'checkCircle' },
  failed: { label: 'Wrong answer', icon: 'xCircle' },
  pending: { label: 'Working', icon: 'clock' },
};

/** @type {import('motion/react').Transition} */
const ENTER = { duration: 0.22, ease: [0.22, 1, 0.36, 1] };

/**
 * Players of a room, best first. `standings` comes from getPlayerStandings() (gameState.js).
 * `showStatus` adds each player's state on the current challenge (only while a round runs).
 * `variant="strip"` is the compact one-line form used in the game bar.
 */
const PlayerList = ({ standings, showStatus = false, ownerId = '', youId = '', variant = 'list' }) => (
  <ul className={`player-list player-list-${variant}`} aria-label="Players">
    <AnimatePresence initial={false}>
      {standings.map((player, index) => {
        const status = STATUS[player.currentStatus] ?? STATUS.pending;
        const isYou = player.id === String(youId);
        return (
          <motion.li
            key={player.id || index}
            layout="position"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={ENTER}
            className={`player-item${isYou ? ' is-you' : ''}`}
          >
            <span className="avatar avatar-sm" aria-hidden="true">
              {player.username?.[0] ?? '?'}
            </span>
            <span className="player-name">
              {player.username}
              {isYou && variant === 'list' && <span className="badge badge-brand">You</span>}
              {player.id === String(ownerId) && variant === 'list' && <span className="badge">Host</span>}
            </span>
            <span className="player-solved tabular" title="Challenges solved this game">
              {player.solved}
              {variant === 'list' && <small> solved</small>}
            </span>
            {showStatus && (
              <span className={`player-status is-${player.currentStatus}`} title={status.label}>
                <Icon name={status.icon} />
                {variant === 'list' && status.label}
              </span>
            )}
          </motion.li>
        );
      })}
    </AnimatePresence>
  </ul>
);

export default PlayerList;
