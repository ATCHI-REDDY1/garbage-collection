import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  LogIn,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { LocationPicker } from '../components/LocationPicker';
import { PriorityBadge, DeptChip } from '../components/StatusBadge';

const SAMPLE_PROMPTS = [
  'Garbage has not been collected near the bus stand for three days and bins are overflowing',
  'Streetlight is not working near the bus stand and the road is pitch dark',
  'Open manhole and sewage overflow near the government school gate',
  'No drinking water supply since morning due to pipe burst',
  'Deep pothole on the main road causing traffic accidents',
];

export function ReportIssuePage({ navigate }) {
  const { user, loadNotifications } = useAuth();
  const [departments, setDepartments] = useState([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState({
    address: '',
    latitude: null,
    longitude: null,
    source: 'address',
  });
  const [photoData, setPhotoData] = useState('');
  const [photoName, setPhotoName] = useState('');

  const [aiResult, setAiResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [overrideDeptId, setOverrideDeptId] = useState('');
  const [overridePriority, setOverridePriority] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);

  useEffect(() => {
    apiFetch('/api/departments').then((d) => setDepartments(d.departments || [])).catch(() => {});
  }, []);

  // Debounced live AI analysis
  useEffect(() => {
    const combined = `${title} ${description}`.trim();
    if (combined.length < 10) {
      setAiResult(null);
      return;
    }
    const timer = setTimeout(async () => {
      setAnalyzing(true);
      try {
        const res = await apiFetch('/api/ai/classify', {
          method: 'POST',
          body: JSON.stringify({ text: combined }),
        });
        setAiResult(res.prediction);
      } catch {
        // leave previous result if transient failure
      } finally {
        setAnalyzing(false);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [title, description]);

  const handleAnalyzeNow = async () => {
    const combined = `${title} ${description}`.trim();
    if (combined.length < 5) return;
    setAnalyzing(true);
    try {
      const res = await apiFetch('/api/ai/classify', {
        method: 'POST',
        body: JSON.stringify({ text: combined }),
      });
      setAiResult(res.prediction);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setError('Photo must be smaller than 4.5 MB.');
      return;
    }
    setError('');
    setPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = () => setPhotoData(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('login', { redirectAfter: 'report' });
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        title,
        description,
        location_address: location.address,
        latitude: location.latitude,
        longitude: location.longitude,
        location_source: location.source,
        photo_data: photoData || null,
        department_id: overrideDeptId ? Number(overrideDeptId) : undefined,
        priority: overridePriority || undefined,
      };
      const res = await apiFetch('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await loadNotifications();
      setCreated(res.complaint);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="container-narrow">
        <div className="card" style={{ textAlign: 'center', padding: '36px 28px' }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 999,
              background: '#d1fae5',
              color: '#047857',
              display: 'grid',
              placeItems: 'center',
              margin: '0 auto 16px',
            }}
          >
            <CheckCircle2 size={30} />
          </div>
          <h1 style={{ margin: '0 0 6px', fontSize: '1.6rem' }}>Complaint Registered & Routed</h1>
          <p style={{ color: 'var(--ink-muted)', margin: '0 0 18px' }}>
            Save your unique tracking ID below. You will receive updates as the department resolves the issue.
          </p>
          <div
            className="mono"
            style={{
              display: 'inline-block',
              fontSize: '1.5rem',
              fontWeight: 700,
              padding: '10px 24px',
              borderRadius: 12,
              background: '#f0fdfa',
              border: '1.5px dashed var(--primary)',
              color: 'var(--primary)',
              marginBottom: 20,
            }}
          >
            {created.complaint_code}
          </div>

          <div
            style={{
              maxWidth: 460,
              margin: '0 auto 24px',
              textAlign: 'left',
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 14,
            }}
          >
            <div className="ai-kv">
              <span className="ai-kv-label">Category</span>
              <strong>{created.category}</strong>
            </div>
            <div className="ai-kv">
              <span className="ai-kv-label">Routed Department</span>
              <DeptChip name={created.department_name} color={created.department_color} />
            </div>
            <div className="ai-kv">
              <span className="ai-kv-label">Assigned Priority</span>
              <PriorityBadge priority={created.priority} />
            </div>
            <div className="ai-kv">
              <span className="ai-kv-label">Location</span>
              <span style={{ fontSize: '0.84rem', textAlign: 'right' }}>{created.location_address}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => navigate('track', { code: created.complaint_code })}>
              Track {created.complaint_code}
            </button>
            <button className="btn btn-secondary" onClick={() => navigate('my-complaints')}>
              View My Complaints
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => {
                setCreated(null);
                setTitle('');
                setDescription('');
                setPhotoData('');
                setPhotoName('');
                setAiResult(null);
                setOverrideDeptId('');
                setOverridePriority('');
              }}
            >
              Report another issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Report a Civic Issue</h1>
          <p>Describe the problem and location. Our Python AI service automatically classifies and routes it.</p>
        </div>
        {!user && (
          <button className="btn btn-navy" onClick={() => navigate('login', { redirectAfter: 'report' })}>
            <LogIn size={16} />
            Sign in to submit
          </button>
        )}
      </div>

      {!user && (
        <div className="alert alert-info">
          <Sparkles size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            You can preview live AI categorization right now. Please sign in before submitting to receive a tracking ID and status notifications.
          </span>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="report-grid">
        <form className="card" onSubmit={handleSubmit}>
          <div className="field">
            <label>Quick Examples (click to try AI categorization)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {SAMPLE_PROMPTS.map((sample, i) => (
                <button
                  key={i}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.75rem', fontWeight: 500 }}
                  onClick={() => {
                    setDescription(sample);
                    setTitle(sample.split(' near ')[0].slice(0, 60));
                  }}
                >
                  Example {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Issue Title (optional)</label>
            <input
              type="text"
              className="input"
              placeholder="e.g. Streetlight not working near bus stand"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label style={{ margin: 0 }}>Complaint Description *</label>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: '2px 8px' }}
                onClick={handleAnalyzeNow}
                disabled={analyzing}
              >
                <Sparkles size={13} />
                Analyze with AI
              </button>
            </div>
            <textarea
              className="textarea"
              placeholder="Describe what the issue is, how long it has persisted, and any safety risks (e.g. near a school, hospital, or busy road)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              minLength={10}
            />
          </div>

          <div className="field">
            <label>Location * (GPS, Interactive Map, or Address)</label>
            <LocationPicker
              address={location.address}
              latitude={location.latitude}
              longitude={location.longitude}
              source={location.source}
              onChange={setLocation}
            />
          </div>

          <div className="field">
            <label>Photo Evidence (optional)</label>
            {photoData ? (
              <div className="photo-preview">
                <img src={photoData} alt="Issue preview" />
                <button
                  type="button"
                  onClick={() => { setPhotoData(''); setPhotoName(''); }}
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    background: 'rgba(15,23,42,0.75)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 999,
                    width: 30,
                    height: 30,
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={16} />
                </button>
                <div style={{ padding: '6px 12px', fontSize: '0.78rem', background: 'var(--surface-muted)', color: 'var(--ink-muted)' }}>
                  {photoName}
                </div>
              </div>
            ) : (
              <label className="dropzone" style={{ display: 'block', margin: 0 }}>
                <input type="file" accept="image/*" onChange={handlePhotoChange} hidden />
                <Upload size={22} color="var(--primary)" style={{ marginBottom: 6 }} />
                <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>Click to attach a photo</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>PNG, JPG, or WEBP up to 4.5 MB</div>
              </label>
            )}
          </div>

          <div className="grid-2" style={{ marginBottom: 18 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Override Department (optional)</label>
              <select
                className="select"
                value={overrideDeptId}
                onChange={(e) => setOverrideDeptId(e.target.value)}
              >
                <option value="">
                  {aiResult ? `Use AI suggestion (${aiResult.department})` : 'Auto-assign with AI'}
                </option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.category})
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Override Priority (optional)</label>
              <select
                className="select"
                value={overridePriority}
                onChange={(e) => setOverridePriority(e.target.value)}
              >
                <option value="">
                  {aiResult ? `Use AI suggestion (${aiResult.priority})` : 'Auto-assign with AI'}
                </option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? <Loader2 size={18} /> : <Send size={17} />}
            {submitting ? 'Submitting & Routing…' : 'Submit Complaint'}
          </button>
        </form>

        <aside className="ai-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span className="ai-badge-top">
              <Sparkles size={13} />
              Live AI Categorization
            </span>
            {analyzing && <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Analyzing…</span>}
          </div>

          <h3 style={{ margin: '12px 0 4px', fontSize: '1.05rem' }}>Smart Routing Preview</h3>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            As you type, our Python NLP engine predicts the best category, department, and urgency level.
          </p>

          {!aiResult ? (
            <div className="ai-result-block" style={{ textAlign: 'center', padding: '26px 16px', color: 'var(--ink-muted)' }}>
              <Sparkles size={26} style={{ opacity: 0.4, marginBottom: 8 }} />
              <div style={{ fontSize: '0.84rem' }}>
                Start typing at least 10 characters in the description to see instant AI categorization.
              </div>
            </div>
          ) : (
            <>
              <div className="ai-result-block">
                <div className="ai-kv">
                  <span className="ai-kv-label">Category</span>
                  <strong>{aiResult.category}</strong>
                </div>
                <div className="ai-kv">
                  <span className="ai-kv-label">Department</span>
                  <DeptChip name={aiResult.department} color={aiResult.department_color} />
                </div>
                <div className="ai-kv">
                  <span className="ai-kv-label">Target SLA</span>
                  <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    {aiResult.sla_hours || 48} hours
                  </span>
                </div>
                <div className="ai-kv">
                  <span className="ai-kv-label">Suggested Priority</span>
                  <PriorityBadge priority={aiResult.priority} />
                </div>
                <div style={{ marginTop: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 600 }}>
                    <span style={{ color: 'var(--ink-muted)' }}>Confidence</span>
                    <span className="mono" style={{ color: 'var(--primary)' }}>{aiResult.confidence}%</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${aiResult.confidence}%` }} />
                  </div>
                </div>
              </div>

              <div className="ai-result-block">
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 4 }}>
                  Priority Reasoning
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  {aiResult.priority_reason}
                </div>

                {aiResult.matched_keywords?.length > 0 && (
                  <>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)', marginTop: 12 }}>
                      Detected Signals
                    </div>
                    <div className="keyword-list">
                      {aiResult.matched_keywords.map((kw) => (
                        <span key={kw} className="keyword-chip">{kw}</span>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {aiResult.category_scores?.length > 1 && (
                <div className="ai-result-block">
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 8 }}>
                    Score Breakdown
                  </div>
                  {aiResult.category_scores.map((cs) => (
                    <div key={cs.category} className="chart-row" style={{ marginBottom: 8 }}>
                      <div className="chart-row-head" style={{ fontSize: '0.76rem' }}>
                        <span>{cs.category}</span>
                        <span className="mono">{cs.share}%</span>
                      </div>
                      <div className="progress-track" style={{ height: 6 }}>
                        <div className="progress-fill" style={{ width: `${cs.share}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ marginTop: 10, fontSize: '0.72rem', color: 'var(--ink-muted)', textAlign: 'right' }}>
                Engine: <code className="mono">{aiResult.engine}</code>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
