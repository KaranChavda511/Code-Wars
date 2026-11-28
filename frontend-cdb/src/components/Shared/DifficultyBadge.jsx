import { getDifficulty } from '../../utils/challenge.js';

const TONE = { Easy: 'badge-success', Medium: 'badge-warning', Hard: 'badge-danger' };

/** Easy / Medium / Hard pill. Accepts the challenge (preferred) or a raw difficulty string. */
const DifficultyBadge = ({ challenge = undefined, difficulty = undefined }) => {
  const level = getDifficulty(challenge ?? { difficulty });
  return <span className={`badge ${TONE[level]}`}>{level}</span>;
};

export default DifficultyBadge;
