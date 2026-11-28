const RADIUS = 15;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const URGENT_SECONDS = 10;

const mmss = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * Round clock: a ring that drains once a second (CSS transition on the stroke, no JS animation)
 * and turns red for the last 10 seconds.
 */
const CountdownRing = ({ secondsLeft, total }) => {
  const fraction = total > 0 ? Math.max(0, Math.min(1, secondsLeft / total)) : 0;
  const urgent = secondsLeft <= URGENT_SECONDS;
  return (
    <span
      className={`countdown${urgent ? ' is-urgent' : ''}${secondsLeft === 0 ? ' is-over' : ''}`}
      role="timer"
      aria-label={`${secondsLeft} seconds left`}
    >
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="countdown-track" cx="18" cy="18" r={RADIUS} />
        <circle
          className="countdown-fill"
          cx="18"
          cy="18"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
        />
      </svg>
      <span className="countdown-text tabular">{mmss(secondsLeft)}</span>
    </span>
  );
};

export default CountdownRing;
