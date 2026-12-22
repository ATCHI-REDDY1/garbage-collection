import React from 'react';
import { StatusBadge } from './StatusBadge';

const STEPS = ['Submitted', 'Assigned', 'In Progress', 'Resolved'];

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ComplaintTimeline({ status, updates = [] }) {
  const currentIdx = status === 'Reopened' ? 2 : STEPS.indexOf(status);

  return (
    <div>
      <div className="stepper" role="list" aria-label="Complaint progress">
        {STEPS.map((step, idx) => {
          let cls = 'step-node';
          if (status === 'Reopened' && idx === 3) cls += ' reopened';
          else if (idx < currentIdx) cls += ' done';
          else if (idx === currentIdx) cls += ' current';
          return (
            <div key={step} className={cls} role="listitem">
              <strong>{step === 'Resolved' && status === 'Reopened' ? 'Reopened' : step}</strong>
              <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>Step {idx + 1}</span>
            </div>
          );
        })}
      </div>

      <div className="timeline-feed">
        {updates.map((item) => (
          <div key={item.id} className="timeline-entry">
            <span className="timeline-dot" />
            <div className="timeline-entry-card">
              <div className="timeline-meta">
                <strong>{item.actor_name}</strong>
                <span style={{ textTransform: 'capitalize' }}>({item.actor_role})</span>
                <StatusBadge status={item.status} />
                <span style={{ marginLeft: 'auto' }}>{formatDateTime(item.created_at)}</span>
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                {item.note}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
