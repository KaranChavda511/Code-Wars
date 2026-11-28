import { useMemo, useState } from 'react';
import useScrollMemory from '../../hooks/useScrollMemory.js';
import { getDifficulty } from '../../utils/challenge.js';
import Icon from '../Shared/Icon.jsx';
import { Chip, DifficultyPips } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import Tooltip from '../ui/tooltip.jsx';
import { MAX_CHALLENGES, ROOM_NAME_MAX, createBlocker, filterChallenges, togglePick, validateCreateRoom } from './lobbyFlow.js';

/**
 * Create a room: a name (1–60) and 1–3 challenges from a filterable picker (the rest lock at 3).
 * Create stays disabled with its reason until both are set; errors show inline once the field
 * was touched or a create was tried, and API `errors[]` land on their field.
 * @param {{
 *   form: { name: string, picked: string[], query: string },
 *   onChange: (patch: Partial<{ name: string, picked: string[], query: string }>) => void,
 *   challenges: any[], loading: boolean, busy: string | null,
 *   apiErrors: Record<string, string>, onClearApiError: (key: string) => void,
 *   onCreate: () => void, nameRef: any,
 * }} props
 */
const CreateRoomPanel = ({ form, onChange, challenges, loading, busy, apiErrors, onClearApiError, onCreate, nameRef }) => {
  const [touched, setTouched] = useState({ name: false, picked: false });
  const [tried, setTried] = useState(false);
  const errors = validateCreateRoom({ name: form.name, picked: form.picked });
  const blocker = createBlocker(errors);
  const nameError = apiErrors.roomName || ((touched.name || tried) && errors.roomName) || '';
  const pickError = apiErrors.challenges || ((touched.picked || tried) && errors.challenges) || '';
  const full = form.picked.length >= MAX_CHALLENGES;
  const visible = useMemo(() => filterChallenges(challenges, form.query), [challenges, form.query]);
  const byId = useMemo(() => new Map(challenges.map((c) => [String(c._id), c])), [challenges]);
  const listRef = useScrollMemory('lobby-picker', { ready: !loading });
  const creating = busy === 'create';

  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (blocker || busy) return;
    onCreate();
  };

  const help = pickError ? null : full ? "That's the maximum. Untick one to swap it." : form.picked.length ? form.picked.map((id) => byId.get(id)?.title ?? 'Challenge').join(' · ') : `Each round is one challenge, 120 s.`;

  return (
    <Panel className="mp-panel mp-create" aria-labelledby="mp-create-title">
      <PanelHeader id="mp-create-title" title="Create a room" subtitle={`Name it, pick 1 to ${MAX_CHALLENGES} challenges`} />
      <form className="mp-create-form" onSubmit={submit} noValidate>
        <div className="field">
          <div className="mp-label-row">
            <label className="field-label" htmlFor="mp-room-name">
              Room name
            </label>
            <span className="mp-counter tabular" aria-hidden="true">
              {form.name.trim().length}/{ROOM_NAME_MAX}
            </span>
          </div>
          <input
            ref={nameRef}
            id="mp-room-name"
            className="input"
            value={form.name}
            placeholder="Friday bug hunt"
            maxLength={ROOM_NAME_MAX + 20}
            autoComplete="off"
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? 'mp-room-name-error' : undefined}
            onChange={(e) => {
              onChange({ name: e.target.value });
              onClearApiError('roomName');
            }}
            onBlur={() => setTouched((t) => ({ ...t, name: true }))}
          />
          {nameError && (
            <span id="mp-room-name-error" className="field-error" role="alert">
              <Icon name="alert" />
              {nameError}
            </span>
          )}
        </div>

        <fieldset className="field mp-pick-field" aria-describedby="mp-pick-help">
          <div className="mp-label-row">
            <legend className="field-label">Challenges</legend>
            <Chip tone={form.picked.length ? 'live' : 'neutral'} size="sm" className="tabular">
              {form.picked.length}/{MAX_CHALLENGES} picked
            </Chip>
          </div>
          <div className="mp-picker" data-invalid={pickError ? true : undefined}>
            <label className="mp-picker-search">
              <Icon name="search" />
              <span className="visually-hidden">Filter challenges</span>
              <input type="search" value={form.query} placeholder="Filter by title or category" onChange={(e) => onChange({ query: e.target.value })} />
            </label>
            <div className="mp-picker-fill">
              <div className="mp-picker-list" ref={listRef}>
                {loading ? (
                  Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={36} radius={10} />)
                ) : visible.length === 0 ? (
                  <p className="mp-picker-empty">{challenges.length ? 'No challenge matches that filter' : 'No challenges yet'}</p>
                ) : (
                  visible.map((c) => {
                    const id = String(c._id);
                    const on = form.picked.includes(id);
                    const locked = !on && full;
                    const difficulty = getDifficulty(c);
                    return (
                      <label key={id} className="mp-prow" data-on={on || undefined} data-locked={locked || undefined} title={locked ? 'Untick one to pick this' : undefined}>
                        <input
                          type="checkbox"
                          className="mp-cbx-input"
                          checked={on}
                          disabled={locked}
                          onChange={() => {
                            onChange({ picked: togglePick(form.picked, id) });
                            setTouched((t) => ({ ...t, picked: true }));
                            onClearApiError('challenges');
                          }}
                        />
                        <span className="mp-cbx" aria-hidden="true">
                          <Icon name={locked ? 'lock' : 'check'} />
                        </span>
                        <span className="mp-prow-text">
                          {c.title}
                          {c.category && <span className="mp-prow-cat"> · {c.category}</span>}
                        </span>
                        <span className="mp-prow-diff" title={difficulty}>
                          <DifficultyPips difficulty={difficulty} />
                          <span className="visually-hidden">{difficulty}</span>
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>
          {pickError ? (
            <span id="mp-pick-help" className="field-error" role="alert">
              <Icon name="alert" />
              {pickError}
            </span>
          ) : (
            <span id="mp-pick-help" className="field-help mp-pick-help">
              {help}
            </span>
          )}
        </fieldset>

        <Tooltip content={blocker} wrap={Boolean(blocker)} side="top">
          <Button
            type="submit"
            variant="live"
            size="lg"
            block
            icon="plus"
            loading={creating}
            disabled={Boolean(blocker) || (Boolean(busy) && !creating)}
            aria-describedby={blocker ? 'mp-create-reason' : undefined}
          >
            Create room
          </Button>
        </Tooltip>
        {blocker && (
          <span id="mp-create-reason" className="visually-hidden">
            {blocker}
          </span>
        )}
      </form>
    </Panel>
  );
};

export default CreateRoomPanel;
