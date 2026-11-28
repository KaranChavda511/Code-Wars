import rough from 'roughjs';

// A sketch drawn in code with Rough.js (fixed seed, so it is identical on every render): a code
// window with a bug on one line, the bug itself crawling, a passing check, and a ladder of bars.
// Colours come from tokens through currentColor on each group (see AuthModal.css).

const gen = rough.generator();
const BASE = { seed: 7, roughness: 1.3, bowing: 1.1, strokeWidth: 2, stroke: 'currentColor' };
const HACHURE = { fill: 'currentColor', fillStyle: 'hachure', hachureGap: 6, fillWeight: 1.4 };

const paths = (drawable) =>
  gen.toPaths(drawable).map((p) => ({ d: p.d, w: p.strokeWidth, filled: Boolean(p.fill) && p.fill !== 'none' }));

const buildScene = () => ({
  window: [
    ...paths(gen.rectangle(36, 92, 288, 196, { ...BASE })),
    ...paths(gen.line(36, 124, 324, 124, { ...BASE, strokeWidth: 1.6 })),
  ],
  dots: [56, 72, 88].flatMap((x, i) => paths(gen.circle(x, 108, 8, { ...BASE, seed: 11 + i, strokeWidth: 1.6 }))),
  code: [
    [60, 152, 220],
    [78, 178, 262],
    [78, 204, 196],
    [78, 230, 244],
    [60, 256, 120],
  ].flatMap(([x1, y, x2], i) => paths(gen.line(x1, y, x2, y, { ...BASE, seed: 20 + i, strokeWidth: 3, roughness: 0.8 }))),
  squiggle: paths(
    gen.path('M78 214 q6 -6 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0', { ...BASE, seed: 31, roughness: 0.6, strokeWidth: 2 })
  ),
  bug: [
    ...paths(gen.ellipse(232, 202, 30, 20, { ...BASE, ...HACHURE, seed: 41, hachureGap: 4 })),
    ...paths(gen.circle(251, 202, 10, { ...BASE, seed: 42 })),
    ...[
      [224, 193, 218, 184],
      [232, 192, 232, 182],
      [240, 193, 246, 184],
      [224, 211, 218, 220],
      [232, 212, 232, 222],
      [240, 211, 246, 220],
      [255, 198, 263, 190],
      [255, 206, 263, 214],
    ].flatMap(([a, b, c, d], i) => paths(gen.line(a, b, c, d, { ...BASE, seed: 50 + i, strokeWidth: 1.6 }))),
  ],
  bars: [
    { x: 64, y: 352, h: 30, tone: 'muted' },
    { x: 110, y: 330, h: 52, tone: 'live' },
    { x: 156, y: 304, h: 78, tone: 'accent' },
  ].map((b, i) => ({ tone: b.tone, d: paths(gen.rectangle(b.x, b.y, 36, b.h, { ...BASE, ...HACHURE, seed: 60 + i })) })),
  ground: paths(gen.line(48, 384, 312, 384, { ...BASE, seed: 70, strokeWidth: 1.6 })),
  check: paths(gen.circle(282, 330, 70, { ...BASE, seed: 80, fill: 'currentColor', fillStyle: 'solid' })),
  tick: paths(gen.linearPath([[262, 330], [276, 344], [302, 316]], { ...BASE, seed: 81, strokeWidth: 4, roughness: 0.7 })),
});

/** Built once, on first render (the generator is deterministic thanks to the fixed seeds). */
let sceneCache = null;
const getScene = () => (sceneCache ??= buildScene());

const Strokes = ({ list, className = '', delay = 0 }) =>
  list.map((p, i) => (
    <path
      key={i}
      d={p.d}
      className={`ai-stroke ${p.filled ? 'is-fill' : ''} ${className}`.trim()}
      pathLength={1}
      strokeWidth={p.w}
      style={/** @type {any} */ ({ '--delay': `${delay + i * 40}ms` })}
    />
  ));

/** The auth modal's illustration pane art (decorative). */
const AuthIllustration = () => {
  const scene = getScene();
  return (
    <svg className="auth-art" viewBox="20 76 320 324" aria-hidden="true" focusable="false">
      <g className="ai-ink">
        <Strokes list={scene.window} />
        <Strokes list={scene.dots} delay={250} />
        <Strokes list={scene.ground} delay={300} />
      </g>
      <g className="ai-muted">
        <Strokes list={scene.code} delay={350} />
      </g>
      <g className="ai-danger">
        <Strokes list={scene.squiggle} delay={700} />
      </g>
      <g className="ai-bug">
        <g className="ai-bug-walk">
          <Strokes list={scene.bug} delay={800} />
        </g>
      </g>
      {scene.bars.map((b, i) => (
        <g key={b.tone} className={`ai-${b.tone}`}>
          <Strokes list={b.d} delay={500 + i * 120} />
        </g>
      ))}
      <g className="ai-check">
        <g className="ai-accent ai-pop">
          <Strokes list={scene.check} delay={1100} />
        </g>
        <g className="ai-on-accent">
          <Strokes list={scene.tick} delay={1300} />
        </g>
      </g>
    </svg>
  );
};

export default AuthIllustration;
