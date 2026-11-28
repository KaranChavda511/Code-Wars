import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Button from './button.jsx';
import { InteractiveCard } from './card.jsx';
import { DifficultyChip, TierBadge, VerdictChip, verdictKind } from './badge.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;
const render = (ui) => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<MemoryRouter>{ui}</MemoryRouter>));
  return container;
};

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
});

describe('InteractiveCard', () => {
  it('renders a router link with the card tone', () => {
    const el = render(
      <InteractiveCard as="link" to="/challenges?selected=c1" tone="live">
        Two Sum
      </InteractiveCard>
    );
    const link = el.querySelector('a');
    expect(link.getAttribute('href')).toBe('/challenges?selected=c1');
    expect(link.dataset.tone).toBe('live');
    expect(link.className).toContain('ui-icard');
  });

  it('makes a clickable div keyboard-operable', () => {
    const onClick = vi.fn();
    const el = render(<InteractiveCard onClick={onClick}>Room</InteractiveCard>);
    const card = el.querySelector('.ui-icard');
    expect(card.getAttribute('role')).toBe('button');
    expect(card.getAttribute('tabindex')).toBe('0');
    act(() => card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('Button', () => {
  it('maps variant and size to the Arena classes', () => {
    const el = render(
      <Button variant="live" size="md" icon="play">
        Run
      </Button>
    );
    const btn = el.querySelector('button');
    expect(btn.className).toBe('btn btn-live btn-md');
    expect(btn.type).toBe('button');
  });

  it('ignores clicks and reports busy while loading', () => {
    const onClick = vi.fn();
    const el = render(
      <Button loading onClick={onClick}>
        Submit
      </Button>
    );
    const btn = el.querySelector('button');
    act(() => btn.click());
    expect(onClick).not.toHaveBeenCalled();
    expect(btn.getAttribute('aria-busy')).toBe('true');
    expect(btn.querySelector('.btn-spinner')).not.toBeNull();
  });
});

describe('badges', () => {
  it('classifies verdicts', () => {
    expect(verdictKind('Accepted')).toBe('accepted');
    expect(verdictKind('solved')).toBe('accepted');
    expect(verdictKind('Wrong answer')).toBe('failed');
    expect(verdictKind('running')).toBe('pending');
  });

  it('renders difficulty pips, verdict text and the tier rank', () => {
    const el = render(
      <>
        <DifficultyChip difficulty="Medium" />
        <VerdictChip verdict="Wrong answer" />
        <TierBadge tier={{ name: 'Challenger', level: 2 }} rank={17} variant="badge" />
      </>
    );
    expect(el.querySelector('[data-difficulty="Medium"]').textContent).toBe('Medium');
    expect(el.querySelector('.ui-verdict').textContent).toBe('Wrong answer');
    expect(el.querySelector('.ui-tier').textContent).toBe('#17');
    expect(el.querySelectorAll('.ui-tier svg path')).toHaveLength(3);
  });
});
