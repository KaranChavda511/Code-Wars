import Icon from './Icon.jsx';

/** Earned badges ("First Solve", "Hard Hitter"…) as small pills. Renders nothing when empty. */
const Achievements = ({ badges = [], className = '' }) => {
  const names = [...new Set((badges ?? []).map((b) => (typeof b === 'string' ? b : b?.name)).filter(Boolean))];
  if (names.length === 0) return null;
  return (
    <ul className={`achievement-list ${className}`} aria-label="Badges">
      {names.map((name) => (
        <li key={name} className="achievement">
          <Icon name="award" />
          {name}
        </li>
      ))}
    </ul>
  );
};

export default Achievements;
