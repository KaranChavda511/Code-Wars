import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';

const format = (n) => Math.round(n).toLocaleString('en-US');

/**
 * A number that counts to its new value when it changes (Magic UI's NumberTicker pattern on
 * motion's `animate`). The first render shows the value as-is: nothing animates on page load.
 * Writes the text directly, so a tick never re-renders React or shifts layout (tabular digits).
 */
const NumberTicker = ({ value, className = '' }) => {
  const ref = useRef(null);
  // React renders only the first value; later values are written by the effect below.
  const [initial] = useState(value);
  const shown = useRef(value);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    const from = shown.current;
    if (!node || from === value) return;
    if (reduceMotion) {
      node.textContent = format(value);
      shown.current = value;
      return;
    }
    const controls = animate(from, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        node.textContent = format(latest);
        shown.current = latest;
      },
    });
    return () => controls.stop();
  }, [value, reduceMotion]);

  return (
    <span ref={ref} className={`tabular ${className}`}>
      {format(initial)}
    </span>
  );
};

export default NumberTicker;
