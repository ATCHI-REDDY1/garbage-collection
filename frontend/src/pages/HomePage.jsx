import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  PlusCircle,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  ArrowRight,
  Building2,
} from 'lucide-react';
import { apiFetch } from '../api';
import { DeptChip } from '../components/StatusBadge';

const WORKFLOW_STEPS = [
  { num: 1, title: 'Submit Issue', desc: 'Description, location & optional photo' },
  { num: 2, title: 'AI Analysis', desc: 'Python NLP predicts category & score' },
  { num: 3, title: 'Location Pin', desc: 'GPS, ward map click or street address' },
  { num: 4, title: 'Auto Routing', desc: 'Forwarded to mapped department' },
  { num: 5, title: 'Priority Level', desc: 'High / Medium / Low urgency assigned' },
  { num: 6, title: 'Track Progress', desc: 'Unique ID e.g. CIVIC1025 & live status' },
  { num: 7, title: 'Notify & Confirm', desc: 'Citizen notified to confirm or reopen' },
];

export function HomePage({ navigate }) {
  const [summary, setSummary] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [trackCode, setTrackCode] = useState('');

  useEffect(() => {
    apiFetch('/api/analytics/summary').then(setSummary).catch(() => {});
    apiFetch('/api/departments').then((d) => setDepartments(d.departments || [])).catch(() => {});
  }, []);

  const handleTrack = (e) => {
    e.preventDefault();
    const cleaned = trackCode.trim().toUpperCase();
    if (cleaned) navigate('track', { code: cleaned });
  };

  const totals = summary?.totals || {
    total: 0,
    in_progress: 0,
    resolved: 0,
    open_high_priority: 0,
    avg_ai_confidence: 0,
  };

  return (
    <div>
      <section className="hero">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div className="hero-eyebrow">
            <Sparkles size={14} />
            AI-Powered Municipal Grievance Portal
          </div>
          <h1>Report civic issues once. Track every step to resolution.</h1>
          <p>
            Describe garbage accumulation, broken streetlights, drainage blockages, water leaks, or road damage.
            Our AI engine categorizes, prioritizes, and routes your complaint straight to the right department.
          </p>
          <div className="hero-cta-row">
            <button className="btn btn-lg" style={{ background: '#ffffff', color: 'var(--navy)' }} onClick={() => navigate('report')}>
              <PlusCircle size={18} />
              Report a Civic Issue
            </button>
            <button
              className="btn btn-lg"
              style={{ background: 'rgba(255,255,255,0.14)', color: '#ffffff', borderColor: 'rgba(255,255,255,0.28)' }}
              onClick={() => navigate('dashboard')}
            >
              Department Portal
              <ArrowRight size={17} />
            </button>
          </div>
        </div>

        <div className="hero-track-card">
          <h3>Track an Existing Complaint</h3>
          <p>Enter your unique tracking ID to inspect live department updates and status timeline.</p>
          <form className="track-input-row" onSubmit={handleTrack}>
            <input
              type="text"
              className="mono"
              placeholder="e.g. CIVIC1025"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" style={{ background: '#14b8a6', color: '#042f2e' }}>
              <Search size={16} />
              Track
            </button>
          </form>
          <div className="sample-codes">
            <span>Try sample IDs:</span>
            {['CIVIC1025', 'CIVIC1024', 'CIVIC1022', 'CIVIC1023'].map((code) => (
              <button
                key={code}
                type="button"
                className="sample-code-btn mono"
                onClick={() => navigate('track', { code })}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Complaints</div>
            <div className="kpi-value">{totals.total}</div>
          </div>
          <span className="kpi-icon" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            <FileText size={20} />
          </span>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active / In Progress</div>
            <div className="kpi-value">{totals.in_progress + (totals.assigned || 0)}</div>
          </div>
          <span className="kpi-icon" style={{ background: '#fef3c7', color: '#b45309' }}>
            <Clock size={20} />
          </span>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Resolved Issues</div>
            <div className="kpi-value">{totals.resolved}</div>
          </div>
          <span className="kpi-icon" style={{ background: '#d1fae5', color: '#047857' }}>
            <CheckCircle2 size={20} />
          </span>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Open High Priority</div>
            <div className="kpi-value">{totals.open_high_priority}</div>
          </div>
          <span className="kpi-icon" style={{ background: '#ffe4e6', color: '#be123c' }}>
            <AlertTriangle size={20} />
          </span>
        </div>
      </section>

      <section className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Complete System Workflow</h2>
            <p className="card-subtitle">From citizen submission to AI routing and verified resolution confirmation</p>
          </div>
          {totals.avg_ai_confidence > 0 && (
            <span className="badge status-resolved mono">
              Avg AI Confidence: {totals.avg_ai_confidence}%
            </span>
          )}
        </div>
        <div className="workflow-grid">
          {WORKFLOW_STEPS.map((s) => (
            <div key={s.num} className="workflow-step">
              <div className="workflow-num">{s.num}</div>
              <strong>{s.title}</strong>
              <span>{s.desc}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Building2 size={18} color="var(--primary)" />
              Automatic Department Mapping
            </h2>
            <p className="card-subtitle">
              Our Python NLP classifier automatically routes each complaint category to the configured municipal team.
            </p>
          </div>
        </div>
        <div className="grid-3">
          {departments.map((d) => (
            <div
              key={d.id}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 16,
                background: 'var(--surface-muted)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <DeptChip name={d.name} color={d.color} />
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  SLA {d.sla_hours}h
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: 4 }}>{d.category}</div>
              <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                {d.description}
              </p>
              <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                {d.open_complaints} open · {d.total_complaints} total
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
