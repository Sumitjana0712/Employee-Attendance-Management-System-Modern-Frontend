import { NavLink, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { Icon } from './Icons';
import ThemeToggle from './ThemeToggle';

const employeeLinks = [
  { label: 'Dashboard', icon: 'dashboard', to: '/employee' },
];

const hrLinks = [
  { label: 'Dashboard', icon: 'dashboard', to: '/hr' },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const links = user?.role === 'hr' ? hrLinks : employeeLinks;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-block">
          <div className="brand-mark">
            <Icon name="brandLogo" size={23} strokeWidth={2} />
          </div>
          <div>
            <div className="brand-name">Attendly</div>
            <div className="brand-caption">Workforce portal</div>
          </div>
        </div>

        <div className="sidebar-section-title">Workspace</div>
        <nav className="sidebar-nav">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <Icon name={link.icon} size={19} />
              <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-divider" />
          <button className="sidebar-link logout-link" onClick={handleLogout} type="button">
            <Icon name="logout" size={19} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {mobileOpen && <button className="mobile-overlay" onClick={() => setMobileOpen(false)} aria-label="Close menu" />}

      <div className="main-shell">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu-button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Icon name="menu" size={22} />
          </button>

          <div className="topbar-date">
            <span className="topbar-dot" />
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>

          <div className="topbar-actions">
            <ThemeToggle />
            <div className="profile-menu">
              <div className="avatar">{user?.name?.charAt(0)?.toUpperCase() || 'U'}</div>
              <div className="profile-text">
                <strong>{user?.name || 'User'}</strong>
                <span>{user?.role === 'hr' ? 'HR Administrator' : 'Employee'}</span>
              </div>
              <Icon name="chevronDown" size={16} />
            </div>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
