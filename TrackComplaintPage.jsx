import React, { useEffect, useState } from 'react';
import {
  Search,
  MapPin,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, PriorityBadge, DeptChip } from '../components/StatusBadge';
import { ComplaintTimeline } from '../components/ComplaintTimeline';

export function TrackComplaintPage({ initialCode }) {
  const { user, loadNotifications } = useAuth();
  const [query, setQuery] = useState(initialCode || 'CIVIC1025');
  const [complaint, setComplaint] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [feedback, setFeedback] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');

  const fetchComplaint = async (codeToLoad) => {
    const cleaned = String(codeToLoad || '').trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    setConfirmMessage('');
    try {
      const data = await apiFetch(`/api/complaints/${encodeURIComponent(cleaned)}`);
      setComplaint(data.complaint);
      setUpdates(data.updates || []);
    } catch (err) {
      setComplaint(null);
      setUpdates([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setQuery(initialCode);
      fetchComplaint(initialCode);
    } else {
      fetchComplaint('CIVIC1025');
    }
  }, [initialCode]);

  const handleConfirm = async (confirmed) => {
    if (!complaint) return;
    setConfirmBusy(true);
    setError('');
    setConfirmMessage('');
    try {
      const data = await apiFetch(`/api/complaints/${complaint.complaint_code}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ confirmed, feedback }),
      });
      setComplaint(data.complaint);
      setUpdates(data.updates || []);
      setFeedback('');
      await loadNotifications();
      setConfirmMessage(
        confirmed
          ? 'Thank you! Resolution confirmed and recorded.'
          : 'Complaint reopened and escalated back to the department.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirmBusy(false);
    }
  };

  const canConfirm =
    user &&
    complaint &&
    (user.id === complaint.citizen_id || user.role === 'admin') &&
    complaint.status === 'Resolved' &&
    complaint.citizen_confirmed === null;

  return (
    <div className="container-narrow">
      <div className="page-header">
        <div>
          <h1>Track Complaint Status</h1>
          <p>Look up any complaint by its unique tracking ID (e.g. CIVIC1025).</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchComplaint(query);
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}
        >
          <input
            type="text"
            className="input mono"
            style={{ flex: 1, minWidth: 200, fontWeight: 700 }}
            placeholder="Enter Tracking ID (e.g. CIVIC1025)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Search size={16} />
            {loading ? 'Searching…' : 'Track ID'}
          </button>
        </form>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10, alignItems: 'center', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
          <span>Quick samples:</span>
          {['CIVIC1021', 'CIVIC1022', 'CIVIC1023', 'CIVIC1024', 'CIVIC1025', 'CIVIC1026'].map((code) => (
            <button
              key={code}
              type="button"
              className="btn btn-secondary btn-sm mono"
              style={{ padding: '2px 8px', fontSize: '0.74rem' }}
              onClick={() => {
                setQuery(code);
                fetchComplaint(code);
              }}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {confirmMessage && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{confirmMessage}</span>
        </div>
      )}

      {complaint && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <span
                  className="mono"
                  style={{
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--primary)',
                    background: '#f0fdfa',
                    padding: '4px 10px',
                    borderRadius: 8,
                    border: '1px solid #99f6e4',
                  }}
                >
                  {complaint.complaint_code}
                </span>
                <StatusBadge status={complaint.status} />
                <PriorityBadge priority={complaint.priority} />
                <DeptChip name={complaint.department_name} color={complaint.department_color} />
              </div>
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                Reported by <strong>{complaint.citizen_name}</strong>
              </span>
            </div>

            <h2 style={{ margin: '0 0 8px', fontSize: '1.3rem' }}>{complaint.title}</h2>
            <p style={{ margin: '0 0 16px', color: 'var(--ink-secondary)', fontSize: '0.94rem' }}>
              {complaint.description}
            </p>

            <div className="grid-2" style={{ gap: 14 }}>
              <div style={{ background: 'var(--surface-muted)', border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Location Details
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: '0.88rem', fontWeight: 600 }}>
                  <MapPin size={15} color="var(--primary)" style={{ marginTop: 2, flexShrink: 0 }} />
                  <span>{complaint.location_address}</span>
                </div>
                {complaint.latitude !== null && complaint.longitude !== null && (
                  <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontSize: '0.78rem' }}>
                    <span className="mono" style={{ color: 'var(--ink-muted)' }}>
                      {Number(complaint.latitude).toFixed(4)}, {Number(complaint.longitude).toFixed(4)}
                    </span>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${complaint.latitude}&mlon=${complaint.longitude}#map=16/${complaint.latitude}/${complaint.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                    >
                      View Map <ExternalLink size={11} />
                    </a>
                  </div>
                )}
              </div>

              <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Sparkles size={13} />
                    AI Categorization Summary
                  </span>
                  {complaint.ai_confidence && (
                    <span className="mono" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--primary)' }}>
                      {complaint.ai_confidence}%
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  <strong>{complaint.ai_category || complaint.category}</strong> → {complaint.ai_department || complaint.department_name}
                </div>
                {complaint.ai_reason && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                    {complaint.ai_reason}
                  </div>
                )}
              </div>
            </div>

            {complaint.photo_url && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Attached Photo
                </div>
                <img
                  src={complaint.photo_url}
                  alt={complaint.title}
                  style={{ maxHeight: 280, maxWidth: '100%', borderRadius: 12, border: '1px solid var(--border)' }}
                />
              </div>
            )}

            {complaint.resolution_note && (
              <div className="alert alert-success" style={{ marginTop: 16, marginBottom: 0 }}>
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ display: 'block', marginBottom: 2 }}>Official Resolution Note</strong>
                  <span>{complaint.resolution_note}</span>
                </div>
              </div>
            )}
          </div>

          {canConfirm && (
            <div className="card" style={{ borderColor: '#6ee7b7', background: '#ecfdf5' }}>
              <h3 className="card-title" style={{ color: '#065f46' }}>Confirm Resolution</h3>
              <p className="card-subtitle" style={{ color: '#047857', marginBottom: 12 }}>
                The department has marked this issue as Resolved. Is the problem completely fixed?
              </p>
              <div className="field" style={{ marginBottom: 12 }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Optional feedback (e.g., Streetlight is glowing brightly now / issue still persists)..."
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button className="btn btn-primary" disabled={confirmBusy} onClick={() => handleConfirm(true)}>
                  <CheckCircle2 size={16} />
                  Confirm Resolved
                </button>
                <button className="btn btn-danger-outline" disabled={confirmBusy} onClick={() => handleConfirm(false)}>
                  <RotateCcw size={16} />
                  Problem Remains — Reopen
                </button>
              </div>
            </div>
          )}

          {complaint.citizen_confirmed === true && (
            <div className="alert alert-success" style={{ margin: 0 }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Citizen verified resolution.</strong>{' '}
                {complaint.citizen_feedback ? `"${complaint.citizen_feedback}"` : ''}
              </span>
            </div>
          )}

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 16 }}>Progress Timeline</h3>
            <ComplaintTimeline status={complaint.status} updates={updates} />
          </div>
        </div>
      )}
    </div>
  );
}
