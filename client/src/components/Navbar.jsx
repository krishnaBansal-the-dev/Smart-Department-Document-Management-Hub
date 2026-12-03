import { NavLink, Link, useNavigate } from 'react-router-dom';
import { Archive, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../AuthContext';
export default function Navbar() {
  const { user, logout } = useAuth(),
    [open, setOpen] = useState(false),
    [error, setError] = useState('');
  const navigate = useNavigate();
  const writer = ['Admin', 'Faculty', 'Staff'].includes(user.role);
  const items =
    user.role === 'Student'
      ? [
          ['/', 'My documents'],
          ['/search', 'Search'],
        ]
      : [
          ['/', 'Dashboard'],
          ['/documents', 'Documents'],
          ['/search', 'Search'],
          ...(writer ? [['/review', 'Needs review']] : []),
          ['/graph', 'Connections'],
          ...(writer ? [['/archive', 'Archive']] : []),
          ...(user.role === 'Admin'
            ? [
                ['/audit', 'Audit trail'],
                ['/users', 'Users'],
              ]
            : []),
        ];
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <Archive size={20} />
          </span>
          <span>
            Folio<small>DEPARTMENT ARCHIVE</small>
          </span>
        </Link>
        <button
          className="icon-button menu-toggle"
          aria-label="Toggle navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav className={open ? 'open' : ''} aria-label="Main navigation">
          {items.map(([path, title]) => (
            <NavLink end={path === '/'} key={path} to={path} onClick={() => setOpen(false)}>
              {title}
            </NavLink>
          ))}
        </nav>
        <div className="user-menu">
          <Link
            className="avatar"
            title={user.name + ' · ' + user.role}
            aria-label="Account settings"
            to="/account"
          >
            {user.name?.slice(0, 2).toUpperCase()}
          </Link>
          <button
            className="icon-button"
            title="Sign out"
            aria-label="Sign out"
            onClick={async () => {
              try {
                await logout();
                navigate('/login');
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>
      {error && (
        <div role="alert" className="notice error">
          {error}
        </div>
      )}
    </>
  );
}
