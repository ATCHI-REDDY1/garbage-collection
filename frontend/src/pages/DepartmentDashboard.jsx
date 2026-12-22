import React, { useEffect, useState, useCallback } from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  X,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, PriorityBadge, DeptChip } from '../components/StatusBadge';
import { StaffManagement } from '../components/StaffManagement';

export function DepartmentDashboard({ navigate }) {
  const { user, loadNotifications } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [scopeAll, setScopeAll] = useState(true);

  const [editing, setEditing] = useState(null);
  const [editStatus, setEditStatus] = useState('');
  const [editPriority, setEditPriority] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);

  const isAuthorized = user && (user.role === 'staff' || user.role === 'admin');

  const loadAll = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (priorityFilter) qs.set('priority', priorityFilter);
      if (deptFilter) qs.set('department_id', deptFilter);
      if (search.trim()) qs.set('search', search.trim());
      if (user.role === 'staff' && scopeAll) qs.set('scope', 'all');

      const [cData, dData, sData] = await Promise.all([
        apiFetch(`/api/complaints?${qs.toString()}`),
        apiFetch('/api/departments'),
        apiFetch('/api/analytics/summary'),
      ]);
      setComplaints(cData.complaints || []);
      setDepartments(dData.departments || []);
      setSummary(sData);
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, statusFilter, priorityFilter, deptFilter, search, scopeAll, user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!isAuthorized) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 44 }}>
        <h2 style={{ margin: '0 0 8px' }}>Department Staff & Admin Portal</h2>
        <p style={{ color: 'var(--ink-muted)', maxWidth: 460, margin: '0 auto 18px' }}>
          Sign in with a municipal department officer or administrator account to review AI-routed complaints, adjust priority, and post resolution updates.
        </p>
        <button className="btn btn-primary" onClick={() => navigate('login', { redirectAfter: 'dashboard' })}>
          Sign In as Staff / Admin
        </button>
      </div>
    );
  }

  const openEditor = (c) => {
    setEditing(c);
    setEditStatus(c.status);
    setEditPriority(c.priority);
    setEditDeptId(String(c.department_id));
    setEditNote('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await apiFetch(`/api/complaints/${editing.complaint_code}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editStatus,
          priority: editPriority,
          department_id: Number(editDeptId),
          note: editNote,
        }),
      });
      setEditing(null);
      await Promise.all([loadAll(), loadNotifications()]);
    } finally {
      setSaving(false);
    }
  };

  const totals = summary?.totals || { total: 0, in_progress: 0, assigned: 0, resolved: 0, open_high_priority: 0 };
  const maxDeptCount = Math.max(...(summary?.by_department || []).map((d) => d.total), 1);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Department Operations Hub</h1>
          <p>
            Signed in as <strong>{user.name}</strong> ({user.role === 'admin' ? 'Administrator — All Departments' : `${user.department_name || 'Staff'}`})
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {user.role === 'staff' && (
            <button
              className={`btn btn-sm ${!scopeAll ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setScopeAll((prev) => !prev)}
            >
              {scopeAll ? 'Viewing: All Depts' : `Viewing: ${user.department_code}`}
            </button>
          )}
          <button className="btn btn-secondary btn-sm" onClick={loadAll}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {user.role === 'admin' && <StaffManagement />}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Complaints</div>
            <div className="kpi-value">{totals.total}</div>
          </div>
          <span className="kpi-icon" style={{ background: '#eff6ff', color: '#1d4ed8' }}><FileText size={20} /></span>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Assigned / Active</div>
            <div className="kpi-value">{totals.assigned + totals.in_progress}</div>
          </div>
          <span className="kpi-icon" style={{ background: '#fef3c7', color: '#b45309' }}><Clock size={20} /></span>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Resolved</div>
            <div className="kpi-value">{totals.resolved}</div>
          </div>
          <span className="kpi-icon" style={{ background: '#d1fae5', color: '#047857' }}><CheckCircle2 size={20} /></span>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Open High Priority</div>
            <div className="kpi-value">{totals.open_high_priority}</div>
          </div>
          <span className="kpi-icon" style={{ background: '#ffe4e6', color: '#be123c' }}><AlertTriangle size={20} /></span>
        </div>
      </div>

      {summary && (
        <div className="grid-2" style={{ marginBottom: 22 }}>
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 14 }}>Workload by Department</h3>
            {summary.by_department.map((d) => (
              <div key={d.id} className="chart-row">
                <div className="chart-row-head">
                  <span>{d.name}</span>
                  <span className="mono" style={{ color: 'var(--ink-muted)' }}>
                    {d.open_count} open / {d.total} total
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${(d.total / maxDeptCount) * 100}%`,
                      background: d.color || 'var(--primary)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 14 }}>Priority Distribution</h3>
            {summary.by_priority.map((p) => {
              const color = p.priority === 'High' ? '#e11d48' : p.priority === 'Medium' ? '#d97706' : '#64748b';
              const pct = totals.total ? Math.round((p.count / totals.total) * 100) : 0;
              return (
                <div key={p.priority} className="chart-row">
                  <div className="chart-row-head">
                    <span>{p.priority} Priority</span>
                    <span className="mono">{p.count} ({pct}%)</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </div>
              );
            })}
            <div style={{ marginTop: 18, padding: 12, borderRadius: 10, background: 'var(--surface-muted)', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Active database engine: <strong className="mono">{summary.db_engine}</strong> ·
              AI avg confidence: <strong className="mono">{summary.totals.avg_ai_confidence}%</strong>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Complaint Queue ({complaints.length})</h3>
        </div>

        <div className="filter-bar">
          <input
            type="text"
            className="input"
            placeholder="Search ID, title, or address…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Reopened'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select className="select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="">All Priorities</option>
            {['High', 'Medium', 'Low'].map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select className="select" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Issue</th>
                <th>Department</th>
                <th>Priority</th>
                <th>Status</th>
                <th>AI Conf.</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Loading complaints…</td></tr>
              ) : complaints.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>No matching complaints.</td></tr>
              ) : (
                complaints.map((c) => (
                  <tr key={c.id}>
                    <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>{c.complaint_code}</td>
                    <td>
                      <div style={{ fontWeight: 600, maxWidth: 260 }}>{c.title}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{c.location_address}</div>
                    </td>
                    <td><DeptChip name={c.department_name} color={c.department_color} /></td>
                    <td><PriorityBadge priority={c.priority} /></td>
                    <td><StatusBadge status={c.status} /></td>
                    <td className="mono" style={{ fontSize: '0.82rem' }}>
                      {c.ai_confidence ? `${c.ai_confidence}%` : '—'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-primary btn-sm" onClick={() => openEditor(c)}>
                          <SlidersHorizontal size={13} />
                          Update
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          title="Open tracking view"
                          onClick={() => navigate('track', { code: c.complaint_code })}
                        >
                          <ExternalLink size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <span className="mono" style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '0.86rem' }}>
                  {editing.complaint_code}
                </span>
                <h2 style={{ margin: '2px 0 0', fontSize: '1.15rem' }}>{editing.title}</h2>
              </div>
              <button className="icon-btn" onClick={() => setEditing(null)}><X size={17} /></button>
            </div>

            <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 0 }}>
              {editing.description}
            </p>

            {editing.ai_reason && (
              <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, padding: 10, fontSize: '0.8rem', marginBottom: 16 }}>
                <strong>AI Suggestion:</strong> {editing.ai_category} → {editing.ai_department} ({editing.ai_priority}, {editing.ai_confidence}%) — {editing.ai_reason}
              </div>
            )}

            <form onSubmit={handleSave}>
              <div className="grid-2">
                <div className="field">
                  <label>Status</label>
                  <select className="select" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                    {['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Reopened'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Review Priority</label>
                  <select className="select" value={editPriority} onChange={(e) => setEditPriority(e.target.value)}>
                    {['High', 'Medium', 'Low'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Assigned Department</label>
                <select className="select" value={editDeptId} onChange={(e) => setEditDeptId(e.target.value)}>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.category})</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>
                  {editStatus === 'Resolved' ? 'Official Resolution Note (sent to citizen)' : 'Progress Update Note (sent to citizen)'}
                </label>
                <textarea
                  className="textarea"
                  style={{ minHeight: 88 }}
                  placeholder={
                    editStatus === 'Resolved'
                      ? 'Describe what action was taken to resolve the issue...'
                      : 'Add an update for the citizen and audit log...'
                  }
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save & Notify Citizen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
