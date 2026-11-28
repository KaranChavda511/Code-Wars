import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import AdminDashboard from '../components/Admin/Dashboard.jsx';
import UserManager from '../components/Admin/UserManager.jsx';
import Icon from '../components/Shared/Icon.jsx';
import './AdminPage.css';

const TABS = [
  { to: '/admin', label: 'Overview', icon: 'monitor', end: true },
  { to: '/admin/users', label: 'Users', icon: 'users', end: false },
];

/** Admin (/admin, /admin/users): platform numbers and the user list. Admins only. */
const AdminPage = () => {
  useDocumentTitle('Admin - CDB');
  const { user } = useAuth();

  if (!user || user.role !== 'admin') return <Navigate to="/" />;

  return (
    <div className="admin">
      <header className="admin-head">
        <div>
          <span className="ui-kicker">
            <Icon name="shield" />
            Admin
          </span>
          <h1 className="admin-title">Control room</h1>
        </div>
        <nav className="ui-seg admin-tabs" aria-label="Admin sections">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className="ui-seg-item">
              <Icon name={t.icon} />
              {t.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<AdminDashboard />} />
        <Route path="/users" element={<UserManager me={String(user.id ?? user._id)} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </div>
  );
};

export default AdminPage;
