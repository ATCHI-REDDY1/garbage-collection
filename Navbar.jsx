import React, { useState, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  Home,
  PlusCircle,
  Search,
  ClipboardList,
  LayoutDashboard,
  Bell,
  LogOut,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar({ route, navigate }) {
  const { user, unreadCount, notifications, logout, markNotificationRead, markAllRead } = useAuth();
  const [open, setOpen] = useState(false);
  const dropRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const isStaffOrAdmin = user && (user.role === 'staff' || user.role === 'admin');

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button className="brand" onClick={() => navigate('home')}>
          <span className="brand-icon">
            <ShieldCheck size={20} />
          </span>
          <span>
            CivicPulse
            <span className="brand-sub">AI Grievance Portal</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          <button
            className={`nav-link ${route.name === 'home' ? 'active' : ''}`}
            onClick={() => navigate('home')}
          >
            <Home size={16} />
            <span>Home</span>
          </button>
          <button
            className={`nav-link ${route.name === 'report' ? 'active' : ''}`}
            onClick={() => navigate('report')}
          >
            <PlusCircle size={16} />
            <span>Report Issue</span>
          </button>
          <button
            className={`nav-link ${route.name === 'track' ? 'active' : ''}`}
            onClick={() => navigate('track')}
          >
            <Search size={16} />
            <span>Track ID</span>
          </button>
          {user && user.role === 'citizen' && (
            <button
              className={`nav-link ${route.name === 'my-complaints' ? 'active' : ''}`}
              onClick={() => navigate('my-complaints')}
            >
              <ClipboardList size={16} />
              <span>My Complaints</span>
            </button>
          )}
          {isStaffOrAdmin && (
            <button
              className={`nav-link ${route.name === 'dashboard' ? 'active' : ''}`}
              onClick={() => navigate('dashboard')}
            >
              <LayoutDashboard size={16} />
              <span>Department Hub</span>
            </button>
          )}
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <div className="notif-wrap" ref={dropRef}>
                <button
                  className="icon-btn"
                  aria-label="Notifications"
                  onClick={() => setOpen((prev) => !prev)}
                >
                  <Bell size={18} />
                  {unreadCount > 0 && <span className="notif-dot">{unreadCount}</span>}
                </button>
                {open && (
                  <div className="notif-dropdown">
                    <div className="notif-head">
                      <span>Updates ({unreadCount} unread)</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {unreadCount > 0 && (
                          <button className="btn btn-ghost" onClick={markAllRead}>
                            Mark all read
                          </button>
                        )}
                        <button
                          className="btn btn-ghost"
                          onClick={() => { setOpen(false); navigate('notifications'); }}
                        >
                          View all
                        </button>
                      </div>
                    </div>
                    <div className="notif-list">
                      {notifications.length === 0 ? (
                        <div style={{ padding: 20, textAlign: 'center', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                          No notifications yet.
                        </div>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            className={`notif-item ${!n.is_read ? 'unread' : ''}`}
                            onClick={async () => {
                              if (!n.is_read) await markNotificationRead(n.id);
                              setOpen(false);
                              if (n.complaint_code) navigate('track', { code: n.complaint_code });
                            }}
                          >
                            <span
                              className="notif-item-dot"
                              style={{ opacity: n.is_read ? 0.15 : 1 }}
                            />
                            <div>
                              <div className="notif-item-title">{n.title}</div>
                              <div className="notif-item-msg">{n.message}</div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="user-pill">
                <span className="avatar">
                  {user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                </span>
                <div className="user-pill-text">
                  <span className="user-pill-name">{user.name.split(' ')[0]}</span>
                  <span className="user-pill-role">
                    {user.role === 'staff' && user.department_code
                      ? `${user.department_code} Staff`
                      : user.role}
                  </span>
                </div>
              </div>

              <button
                className="icon-btn"
                title="Sign out"
                aria-label="Sign out"
                onClick={() => { logout(); navigate('home'); }}
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={() => navigate('login')}>
              <LogIn size={15} />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
