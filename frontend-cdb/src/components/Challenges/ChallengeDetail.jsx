import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import useChallengeQuery from '../../hooks/useChallengeQuery.js';
import { useChallengeStatsQuery } from '../../hooks/queries.js';
import { getCategory, getDifficulty, getSummary } from '../../utils/challenge.js';
import { HINT_COST, pointsFor } from '../../utils/challengeBrowser.js';
import { attemptSeries } from '../../utils/workspace.js';
import { timeAgo } from '../../utils/time.js';
import Icon from '../Shared/Icon.jsx';
import Button from '../ui/button.jsx';
import { Chip, DifficultyChip } from '../ui/badge.jsx';
import { Kbd } from '../ui/kbd.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { SampleTests, StatusChip } from './ChallengeBits.jsx';
import { AcceptanceDonut, AttemptsVsAverage } from './ChallengeCharts.jsx';

const Label = ({ icon, children }) => (
  <div className="cb-lbl">
    <Icon name={icon} />
    {children}
  </div>
);

const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/**
 * The detail pane of /challenges: the selected challenge with its sample tests, your attempts,
 * the acceptance donut, attempts vs the difficulty average, the points it is worth and the
 * primary action (Open in editor, or Log in to solve when signed out).
 * @param {{ challenge: any, status: 'solved' | 'tried' | 'new' | null, userId: string | null, onOpen: () => void }} props
 */
const ChallengeDetail = ({ challenge, status, userId, onOpen }) => {
  const id = String(challenge._id);
  const full = useChallengeQuery(id);
  const stats = useChallengeStatsQuery(id, userId, { placeholderData: undefined });
  const difficulty = getDifficulty(challenge);
  const pts = pointsFor(challenge);
  const hints = challenge.hintCount ?? 0;
  const tests = challenge.tests ?? full.data?.testCases?.length ?? 0;
  const hidden = challenge.hidden ?? 0;
  const samples = full.data?.testCases ?? [];
  const attempts = stats.data?.attempts ?? challenge.attempts ?? 0;
  const acceptance = stats.data?.acceptance ?? challenge.acceptance ?? 0;
  const accepted = stats.data?.accepted ?? Math.round((attempts * acceptance) / 100);
  const mine = attemptSeries(stats.data?.mine).reverse();
  const wrong = mine.filter((a) => !a.accepted).length;
  const summary = getSummary(challenge.description ?? full.data?.description);

  return (
    <motion.div
      key={id}
      className="cd"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="cd-head">
        <div className="cd-title">
          <div className="cd-chips">
            <DifficultyChip difficulty={difficulty} />
            {getCategory(challenge) && <Chip>{getCategory(challenge)}</Chip>}
            <StatusChip status={status} wrong={status === 'tried' ? wrong : 0} />
          </div>
          <h2 id="cd-title">{challenge.title}</h2>
          <span className="cd-fn">{challenge.functionName || 'solve'}()</span>
        </div>
        {userId ? (
          <Button variant="primary" size="lg" icon="code" onClick={onOpen} className="cd-open">
            Open in editor
            <Kbd>↵</Kbd>
          </Button>
        ) : (
          <Button
            as={Link}
            to="/login"
            state={{ from: `/challenges/${id}` }}
            variant="primary"
            size="lg"
            icon="user"
            className="cd-open"
          >
            Log in to solve
          </Button>
        )}
      </header>

      <dl className="cd-meta">
        <div>
          <dt>First solve</dt>
          <dd className="is-accent">
            +{pts}
            <small>pts</small>
          </dd>
        </div>
        <div>
          <dt>Tests</dt>
          <dd>
            {tests}
            <small>{hidden} hidden</small>
          </dd>
        </div>
        <div>
          <dt>Hints</dt>
          <dd>
            {hints}
            <small>−{HINT_COST} pts each</small>
          </dd>
        </div>
        <div>
          <dt>Solved by</dt>
          <dd>
            {challenge.solvedBy ?? stats.data?.solvedBy ?? 0}
            <small>players</small>
          </dd>
        </div>
      </dl>

      <div className="cd-body">
        <div className="cd-main">
          <Label icon="book">Description</Label>
          {summary ? <p className="cd-summary">{summary}</p> : <p className="cd-summary is-muted">No description.</p>}

          <Label icon="eye">
            Sample tests · {full.data ? samples.length : '…'} of {tests}
            {hidden > 0 && (
              <Chip size="sm" icon="lock">
                {hidden} hidden on Submit
              </Chip>
            )}
          </Label>
          {full.isPending ? (
            <div className="cb-samp">
              <Skeleton width="80%" />
              <Skeleton width="64%" />
            </div>
          ) : samples.length ? (
            <SampleTests functionName={challenge.functionName} tests={samples.slice(0, 3)} />
          ) : (
            <p className="cd-summary is-muted">No public examples.</p>
          )}

          {userId && (
            <>
              <Label icon="history">Your attempts</Label>
              {stats.isPending ? (
                <Skeleton width="70%" />
              ) : mine.length ? (
                <ul className="cd-att">
                  {mine.slice(0, 4).map((a) => (
                    <li key={a.n}>
                      <span className={a.accepted ? 'is-ok' : 'is-bad'}>
                        <Icon name={a.accepted ? 'check' : 'x'} />
                      </span>
                      <span>{a.accepted ? 'Accepted' : 'Wrong answer'}</span>
                      <span className="cd-m">{a.total ? `${a.passed}/${a.total}` : ''}</span>
                      <span className="cd-m">{timeAgo(a.at)}</span>
                      <span className="cd-m">{a.runtime !== null ? `${a.runtime} ms` : ''}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="cd-summary is-muted">No attempts yet.</p>
              )}
            </>
          )}
        </div>

        <aside className="cd-side" aria-label="Challenge stats">
          <div className="cd-box cd-donut">
            <AcceptanceDonut accepted={accepted} attempts={attempts} acceptance={acceptance} />
            <div className="cd-legend">
              <span className="cd-lg">
                <i data-c="accent" />
                <b className="tabular">{accepted}</b> accepted
              </span>
              <span className="cd-lg">
                <i data-c="neutral" />
                <b className="tabular">{Math.max(0, attempts - accepted)}</b> other attempts
              </span>
              <span className="cd-note">
                {difficulty} avg {stats.data ? `${stats.data.difficultyAvg?.acceptance ?? 0}%` : '…'}
              </span>
            </div>
          </div>
          <div className="cd-box">
            <Label icon="target">Attempts vs accepted</Label>
            {stats.data ? (
              <AttemptsVsAverage attempts={attempts} accepted={accepted} avg={stats.data.difficultyAvg ?? { attempts: 0, accepted: 0 }} difficulty={difficulty} />
            ) : (
              <Skeleton height={150} radius={10} />
            )}
          </div>
          <div className="cd-box">
            <Label icon="bolt">Points</Label>
            <div className="cd-pts">
              <span>First solve</span>
              <b className="is-accent">+{pts}</b>
            </div>
            {hints > 0 && (
              <div className="cd-pts">
                <span>
                  With all {hints} {hints === 1 ? 'hint' : 'hints'}
                </span>
                <b>{signed(pts - HINT_COST * hints)}</b>
              </div>
            )}
            <div className="cd-pts">
              <span>Solving again</span>
              <b>0</b>
            </div>
          </div>
        </aside>
      </div>
    </motion.div>
  );
};

export default ChallengeDetail;
