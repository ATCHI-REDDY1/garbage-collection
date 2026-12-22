import React from 'react';
import { Bell, CheckCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function NotificationsPage({ navigate }) {
  const { user, notifications, unreadCount, markNotificationRead, markAllRead } = useAuth();

  if (!user) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h2>Sign in to view notifications</h2>
        <button className="btn btn-primary" onClick={() => navigate('login', { redirectAfter: 'notifications' })}>
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="container-narrow">
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>Status updates, department assignments, and resolution alerts ({unreadCount} unread).</p>
        </div>
        {unreadCount > 0 && (
          <button className="btn btn-secondary btn-sm" onClick={markAllRead}>
            <CheckCheck size={15} />
            Mark All Read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--ink-muted)' }}>
          <Bell size={28} style={{ opacity: 0.4, marginBottom: 8 }} />
          <div>You have no notifications yet.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notifications.map((n) => (
            <div
              key={n.id}
              className="card"
              style={{
                padding: 16,
                background: n.is_read ? '#fff' : '#f0fdfa',
                borderColor: n.is_read ? 'var(--border)' : '#99f6e4',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div style={{ flex: 1, minWidth: 240 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  {!n.is_read && (
                    <span className="badge status-assigned" style={{ fontSize: '0.68rem' }}>New</span>
                  )}
                  <strong style={{ fontSize: '0.94rem' }}>{n.title}</strong>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{n.message}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {!n.is_read && (
                  <button className="btn btn-ghost" onClick={() => markNotificationRead(n.id)}>
                    Mark read
                  </button>
                )}
                {n.complaint_code && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={async () => {
                      if (!n.is_read) await markNotificationRead(n.id);
                      navigate('track', { code: n.complaint_code });
                    }}
                  >
                    Open {n.complaint_code}
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
