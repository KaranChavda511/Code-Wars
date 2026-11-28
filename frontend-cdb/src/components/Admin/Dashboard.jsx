import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import API from '../../services/api.js';
import { describeLoadError } from '../../services/errors.js';
import useECharts from '../../hooks/useECharts.js';
import { usePlatformStatsQuery } from '../../hooks/queries.js';
import { timeAgo } from '../../utils/time.js';
import PanelAction from '../Arena/PanelAction.jsx';
import Avatar from '../ui/avatar.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import Stat from '../ui/stat.jsx';
import { EmptyState, ErrorState } from '../ui/states.jsx';
import { VerdictChip } from '../ui/badge.jsx';

const fmt = new Intl.NumberFormat('en');

/** GET /admin/stats: counts and the five latest submissions. */
const useAdminStatsQuery = () =>
  useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: async ({ signal }) => (await API.get('/admin/stats', { signal })).data,
    staleTime: 30_000,
  });

/** Attempts and accepted per difficulty (bars) with the acceptance rate (line). */
const difficultyOption = (rows) => (c) => ({
  legend: { top: 0, left: 0 },
  grid: { left: 40, right: 44, top: 36, bottom: 24 },
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  xAxis: { type: 'category', data: rows.map((d) => d.difficulty) },
  yAxis: [
    { type: 'value', splitNumber: 4 },
    { type: 'value', max: 100, splitLine: { show: false }, axisLabel: { formatter: '{value}%' } },
  ],
  series: [
    { name: 'Attempts', type: 'bar', data: rows.map((d) => d.attempts), itemStyle: { color: c.neutral }, barWidth: 24, barGap: '15%' },
    { name: 'Accepted', type: 'bar', data: rows.map((d) => d.accepted), itemStyle: { color: c.accent }, barWidth: 24 },
    {
      name: 'Acceptance',
      type: 'line',
      yAxisIndex: 1,
      data: rows.map((d) => d.acceptance),
      itemStyle: { color: c.live },
      lineStyle: { color: c.live, width: 2 },
      symbolSize: 8,
      label: { show: true, formatter: '{c}%', color: c.muted, fontSize: 11, fontWeight: 600, position: 'right', distance: 8 },
    },
  ],
});

/** Admin overview: platform totals, acceptance by difficulty and the latest submissions. */
const AdminDashboard = () => {
  const admin = useAdminStatsQuery();
  const platform = usePlatformStatsQuery();
  const rows = useMemo(() => platform.data?.difficulty ?? [], [platform.data]);
  const option = useMemo(() => (rows.length ? difficultyOption(rows) : null), [rows]);
  const chartRef = useECharts(option);
  const totals = platform.data?.totals;
  const tiles = [
    { label: 'Players', value: admin.data?.usersCount ?? totals?.users },
    { label: 'Challenges', value: admin.data?.challengesCount ?? totals?.challenges },
    { label: 'Submissions', value: admin.data?.submissionsCount ?? totals?.submissions },
    { label: 'Accepted', value: totals?.accepted },
  ];
  const recent = admin.data?.recentSubmissions ?? [];

  return (
    <div className="admin-grid">
      <div className="admin-tiles">
        {tiles.map((t) => (
          <Panel key={t.label} className="admin-tile">
            {t.value === undefined ? <Skeleton height={52} width={120} /> : <Stat value={fmt.format(t.value)} label={t.label} size="lg" />}
          </Panel>
        ))}
      </div>

      <Panel className="admin-chart-panel" aria-labelledby="admin-diff-title">
        <PanelHeader id="admin-diff-title" title="Acceptance by difficulty" subtitle="All submissions" />
        <div className="admin-chart">
          {platform.isError && !platform.data ? (
            <ErrorState compact title="Stats did not load" description={null} onRetry={() => platform.refetch()} />
          ) : (
            <>
              {!option && <Skeleton className="admin-fill" height="100%" radius={12} />}
              <div ref={chartRef} className="admin-fill" role="img" aria-label="Attempts, accepted and acceptance rate by difficulty" />
            </>
          )}
        </div>
      </Panel>

      <Panel className="admin-recent" aria-labelledby="admin-recent-title">
        <PanelHeader id="admin-recent-title" title="Latest submissions" subtitle="The five most recent" actions={<PanelAction to="/admin/users">Users</PanelAction>} />
        {admin.isPending ? (
          <div className="admin-recent-list">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} height={44} radius={10} />
            ))}
          </div>
        ) : admin.isError ? (
          <ErrorState
            compact
            title="Submissions did not load"
            description={describeLoadError(admin.error, 'Try again in a moment.')}
            onRetry={() => admin.refetch()}
          />
        ) : recent.length === 0 ? (
          <EmptyState compact icon="code" title="No submissions yet" />
        ) : (
          <ul className="admin-recent-list">
            {recent.map((s) => (
              <li key={s._id} className="admin-sub">
                <Avatar name={s.user?.username ?? '?'} size={30} />
                <span className="admin-sub-text">
                  <b>{s.user?.username ?? 'Deleted user'}</b>
                  {s.challenge?._id ? (
                    <Link to={`/challenges/${s.challenge._id}`}>{s.challenge.title}</Link>
                  ) : (
                    <span>{s.challenge?.title ?? 'Removed challenge'}</span>
                  )}
                </span>
                <VerdictChip verdict={s.isCorrect ? 'Accepted' : 'Wrong answer'} label={s.isCorrect ? 'Accepted' : 'Wrong'} />
                <span className="admin-sub-time">{timeAgo(s.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
};

export default AdminDashboard;
