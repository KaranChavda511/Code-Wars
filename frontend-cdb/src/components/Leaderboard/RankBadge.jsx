import './RankBadge.css';

const MEDALS = { 1: 'gold', 2: 'silver', 3: 'bronze' };

/** A rank as a fixed-width chip; the top three get a medal tint (text stays AA on each). */
const RankBadge = ({ rank, size = 'md' }) => (
  <span className={`rank-badge rank-${MEDALS[rank] ?? 'plain'} rank-badge-${size}`} aria-label={`Rank ${rank}`}>
    {rank}
  </span>
);

export default RankBadge;
