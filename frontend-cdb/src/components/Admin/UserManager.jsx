import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import API from '../../services/api.js';
import { describeLoadError, notifyError } from '../../services/errors.js';
import { queryKeys } from '../../hooks/queries.js';
import useScrollMemory from '../../hooks/useScrollMemory.js';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { Chip } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import { useConfirm } from '../ui/confirm.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { EmptyState, ErrorState } from '../ui/states.jsx';
import { Segmented } from '../ui/tabs.jsx';
import Tooltip from '../ui/tooltip.jsx';

const USERS_KEY = ['admin', 'users'];

/**
 * Every account (best score first) with search, a role switch and delete. Both changes ask
 * first; deleting is the red confirm. You cannot change or delete yourself, and admins cannot
 * be deleted until they are made players.
 * @param {{ me: string }} props
 */
const UserManager = ({ me }) => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [term, setTerm] = useState('');
  const [busy, setBusy] = useState(/** @type {string | null} */ (null));
  const users = useQuery({
    queryKey: USERS_KEY,
    queryFn: async ({ signal }) => {
      const { data } = await API.get('/admin/users', { signal });
      return Array.isArray(data) ? data : [];
    },
    staleTime: 30_000,
  });
  const list = useMemo(() => users.data ?? [], [users.data]);
  const scrollRef = useScrollMemory('admin-users', { ready: list.length > 0 });

  const q = term.trim().toLowerCase();
  const shown = useMemo(
    () => (q ? list.filter((u) => u.username?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)) : list),
    [list, q]
  );

  const patch = (id, fn) => queryClient.setQueryData(USERS_KEY, (/** @type {any[] | undefined} */ prev) => (prev ? fn(prev) : prev));

  const changeRole = async (u, role) => {
    if (role === u.role) return;
    const ok = await confirm({
      title: role === 'admin' ? `Make ${u.username} an admin?` : `Make ${u.username} a player?`,
      description: role === 'admin' ? 'They can manage users and challenges.' : 'They lose access to this admin area.',
      confirmLabel: role === 'admin' ? 'Make admin' : 'Make player',
      tone: role === 'admin' ? 'live' : 'default',
    });
    if (!ok) return;
    setBusy(u._id);
    try {
      const { data } = await API.put(`/admin/users/${u._id}/role`, { role });
      patch(u._id, (prev) => prev.map((x) => (x._id === u._id ? { ...x, role: data?.role ?? role } : x)));
      toast.success('Role updated', { description: `${u.username} is now ${role === 'admin' ? 'an admin' : 'a player'}.` });
    } catch (err) {
      notifyError(err, 'Could not change the role');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (u) => {
    const ok = await confirm({
      title: `Delete ${u.username}?`,
      description: 'Their account, score and submissions go for good.',
      confirmLabel: 'Delete user',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(u._id);
    try {
      await API.delete(`/admin/users/${u._id}`);
      patch(u._id, (prev) => prev.filter((x) => x._id !== u._id));
      queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard });
      toast.success('User deleted', { description: u.username });
    } catch (err) {
      notifyError(err, 'Could not delete the user');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel className="admin-users" aria-labelledby="admin-users-title">
      <PanelHeader
        id="admin-users-title"
        title="Users"
        subtitle={users.data ? `${shown.length} of ${list.length}` : null}
        actions={
          <label className="input-icon admin-search">
            <Icon name="search" />
            <span className="visually-hidden">Search users</span>
            <input className="input" type="search" placeholder="Name or email" value={term} onChange={(e) => setTerm(e.target.value)} />
          </label>
        }
      />
      {users.isError && !users.data ? (
        <ErrorState compact title="Users did not load" description={describeLoadError(users.error, 'Try again.')} onRetry={() => users.refetch()} />
      ) : (
        <div className="admin-table-scroll" ref={scrollRef}>
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Player</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col" className="admin-num">
                  Score
                </th>
                <th scope="col" className="admin-num">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.isPending
                ? Array.from({ length: 8 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      <td colSpan={5}>
                        <Skeleton height={20} />
                      </td>
                    </tr>
                  ))
                : shown.map((u) => {
                    const self = String(u._id) === me;
                    const reason = self ? 'This is you' : u.role === 'admin' ? 'Make them a player first' : null;
                    return (
                      <tr key={u._id} data-me={self || undefined}>
                        <td>
                          <span className="admin-user">
                            <Avatar name={u.username} size={30} me={self} />
                            <b>{u.username}</b>
                            {self && (
                              <Chip tone="live" size="sm">
                                You
                              </Chip>
                            )}
                          </span>
                        </td>
                        <td className="admin-email">{u.email}</td>
                        <td>
                          {self ? (
                            <Chip tone="neutral" size="sm" icon="shield">
                              Admin
                            </Chip>
                          ) : (
                            <Segmented
                              size="sm"
                              ariaLabel={`Role for ${u.username}`}
                              value={u.role}
                              onValueChange={(v) => changeRole(u, v)}
                              items={[
                                { value: 'user', label: 'Player', disabled: busy === u._id },
                                { value: 'admin', label: 'Admin', disabled: busy === u._id },
                              ]}
                            />
                          )}
                        </td>
                        <td className="admin-num tabular">{u.score ?? 0}</td>
                        <td className="admin-num">
                          <Tooltip content={reason} wrap={Boolean(reason)}>
                            <Button
                              variant="ghost"
                              size="sm"
                              icon="trash"
                              className="admin-delete"
                              disabled={Boolean(reason) || busy === u._id}
                              loading={busy === u._id}
                              onClick={() => remove(u)}
                              aria-label={`Delete ${u.username}`}
                            >
                              Delete
                            </Button>
                          </Tooltip>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
          {users.data && shown.length === 0 && <EmptyState compact icon="search" title="No users match" />}
        </div>
      )}
    </Panel>
  );
};

export default UserManager;
