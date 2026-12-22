import React, { useEffect, useState } from 'react';
import { PlusCircle, ArrowRight, CheckCircle2, AlertTriangle, MapPin } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, PriorityBadge, DeptChip } from '../components/StatusBadge';

export function MyComplaintsPage({ navigate }) {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const qs = new URLSearchParams({ mine: 'true' });
    if (statusFilter) qs.set('status', statusFilter);
    apiFetch(`/api/complaints?${qs.toString()}`)
      .then((d) => setComplaints(d.complaints || []))
      .finally(() => setLoading(false));
  }, [user, statusFilter]);

  if (!user) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h2>Sign in to view your complaints</h2>
        <button className="btn btn-primary" onClick={() => navigate('login', { redirectAfter: 'my-complaints' })}>
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Complaints</h1>
          <p>Track submitted civic issues, review department updates, and confirm resolutions.</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('report')}>
          <PlusCircle size={16} />
          Report New Issue
        </button>
      </div>

      <div className="filter-bar">
        {['', 'Submitted', 'Assigned', 'In Progress', 'Resolved', 'Reopened'].map((st) => (
          <button
            key={st || 'all'}
            className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setStatusFilter(st)}
          >
            {st || 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Loading complaints…</div>
      ) : complaints.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <h3 style={{ margin: '0 0 8px' }}>No complaints found</h3>
          <p style={{ color: 'var(--ink-muted)', margin: '0 0 16px' }}>
            {statusFilter ? `No complaints with status "${statusFilter}".` : 'You have not reported any civic issues yet.'}
          </p>
          <button className="btn btn-primary" onClick={() => navigate('report')}>
            Report Your First Issue
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {complaints.map((c) => {
            const needsConfirm = c.status === 'Resolved' && c.citizen_confirmed === null;
            return (
              <div
                key={c.id}
                className="card"
                style={{
                  borderColor: needsConfirm ? '#6ee7b7' : undefined,
                  padding: 18,
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span className="mono" style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--primary)' }}>
                        {c.complaint_code}
                      </span>
                      <StatusBadge status={c.status} />
                      <PriorityBadge priority={c.priority} />
                      <DeptChip name={c.department_name} color={c.department_color} />
                    </div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '1.02rem' }}>{c.title}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                      <MapPin size={13} />
                      {c.location_address}
                    </div>
                    {needsConfirm && (
                      <div style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600, color: '#047857' }}>
                        <AlertTriangle size={14} />
                        Action needed: Please confirm if this issue is resolved.
                      </div>
                    )}
                    {c.citizen_confirmed === true && (
                      <div style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: '#047857' }}>
                        <CheckCircle2 size={14} />
                        Resolution confirmed by you
                      </div>
                    )}
                  </div>
                  <button
                    className={`btn btn-sm ${needsConfirm ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => navigate('track', { code: c.complaint_code })}
                  >
                    {needsConfirm ? 'Review & Confirm' : 'Track Progress'}
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
