import { useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import useChallengeQuery from '../hooks/useChallengeQuery.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { describeLoadError } from '../services/errors.js';
import ChallengeWorkspace from '../components/Workspace/ChallengeWorkspace.jsx';
import Button from '../components/ui/button.jsx';
import { Link } from 'react-router-dom';
import Skeleton from '../components/ui/skeleton.jsx';
import { EmptyState, ErrorState } from '../components/ui/states.jsx';
import '../components/Workspace/Workspace.css';

/** The workspace's frame while the challenge loads (only on a cold visit: the list prefetches it). */
const WorkspaceSkeleton = () => (
  <div className="ws" aria-busy="true" aria-label="Loading challenge">
    <div className="ws-bar">
      <Skeleton width={40} height={40} radius={11} />
      <Skeleton width={220} height={30} />
      <span className="ws-sp" />
      <Skeleton width={260} height={40} radius={11} />
    </div>
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '32% 1fr', gap: 12, minHeight: 0 }}>
      <Skeleton height="100%" radius={18} />
      <Skeleton height="100%" radius={18} />
    </div>
  </div>
);

/** /challenges/:id: one challenge in the workspace. */
const ChallengePage = () => {
  const { id } = useParams();
  const { user, isLoading: checkingSession } = useAuth();
  const query = useChallengeQuery(id);
  const challenge = query.data;
  useDocumentTitle(challenge ? `${challenge.title} - CDB` : 'Challenge - CDB');

  // Also wait for a stored session to be checked, so a signed-in player never sees the signed-out toolbar flash.
  if (query.isPending || checkingSession) return <WorkspaceSkeleton />;

  if (query.isError) {
    return (
      <div className="page">
        <ErrorState title="Challenge did not load" description={describeLoadError(query.error, 'Failed to load this challenge')} onRetry={() => query.refetch()} retrying={query.isFetching} />
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="page">
        <EmptyState
          icon="search"
          title="Challenge not found"
          description="The link may be wrong, or it was removed."
          action={
            <Button as={Link} to="/challenges" variant="primary" size="md" icon="target">
              Browse challenges
            </Button>
          }
        />
      </div>
    );
  }

  // Keyed by challenge and user: a skip or a sign-in starts a fresh session (draft, hints).
  return <ChallengeWorkspace key={`${challenge._id}:${user?.id ?? user?._id ?? 'anon'}`} challenge={challenge} />;
};

export default ChallengePage;
