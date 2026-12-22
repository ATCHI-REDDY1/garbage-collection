import React from 'react';
import { CheckCircle2, Clock, Send, Wrench, AlertTriangle, ArrowUp, Minus, ArrowDown } from 'lucide-react';

export function StatusBadge({ status }) {
  const map = {
    Submitted: { cls: 'status-submitted', Icon: Send },
    Assigned: { cls: 'status-assigned', Icon: Clock },
    'In Progress': { cls: 'status-in-progress', Icon: Wrench },
    Resolved: { cls: 'status-resolved', Icon: CheckCircle2 },
    Reopened: { cls: 'status-reopened', Icon: AlertTriangle },
  };
  const cfg = map[status] || map.Submitted;
  const Icon = cfg.Icon;
  return (
    <span className={`badge ${cfg.cls}`}>
      <Icon size={12} />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const map = {
    High: { cls: 'priority-high', Icon: ArrowUp },
    Medium: { cls: 'priority-medium', Icon: Minus },
    Low: { cls: 'priority-low', Icon: ArrowDown },
  };
  const cfg = map[priority] || map.Medium;
  const Icon = cfg.Icon;
  return (
    <span className={`badge ${cfg.cls}`}>
      <Icon size={12} />
      {priority} Priority
    </span>
  );
}

export function DeptChip({ name, color }) {
  return (
    <span className="dept-chip">
      <span className="dept-dot" style={{ background: color || '#0f766e' }} />
      {name}
    </span>
  );
}
