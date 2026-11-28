import { Link, useLocation } from 'react-router-dom';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import Illustration from '../components/Shared/Illustration.jsx';
import Button from '../components/ui/button.jsx';
import { Panel } from '../components/ui/card.jsx';
import '../components/Arena/arena.css';
import './NotFoundPage.css';

/** 404: says what was asked for and offers the two ways back in. */
const NotFoundPage = () => {
  useDocumentTitle('Not found - CDB');
  const { pathname } = useLocation();

  return (
    <div className="nf">
      <Panel className="nf-panel" aria-labelledby="nf-title">
        <Illustration name="notFound" size={176} />
        <span className="nf-code tabular" aria-hidden="true">
          404
        </span>
        <h1 className="nf-title" id="nf-title">
          Page not found
        </h1>
        <p className="nf-path">
          Nothing at <code>{pathname}</code>
        </p>
        <div className="nf-actions">
          <Button as={Link} to="/" variant="primary" size="lg" icon="home">
            Battle hub
          </Button>
          <Button as={Link} to="/challenges" variant="secondary" size="lg" icon="target">
            Practice
          </Button>
        </div>
      </Panel>
    </div>
  );
};

export default NotFoundPage;
