import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api';

export function StaffManagement() {
  const [staff, setStaff] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    department_id: '',
  });

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [staffData, departmentData] = await Promise.all([
        apiFetch('/api/staff'),
        apiFetch('/api/departments'),
      ]);
      setStaff(staffData.staff || []);
      setDepartments(departmentData.departments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const data = await apiFetch('/api/staff', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          department_id: Number(form.department_id),
        }),
      });
      setStaff((current) => [...current, data.staff].sort((a, b) => a.name.localeCompare(b.name)));
      setForm({ name: '', email: '', phone: '', password: '', department_id: '' });
      setSuccess(`Staff account for ${data.staff.name} created.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (member) => {
    const confirmed = window.confirm(
      `Delete staff account for ${member.name} (${member.email})? This cannot be undone.`
    );
    if (!confirmed) return;

    setError('');
    setSuccess('');
    setDeletingId(member.id);
    try {
      await apiFetch(`/api/staff/${member.id}`, { method: 'DELETE' });
      setStaff((current) => current.filter((item) => item.id !== member.id));
      setSuccess(`Staff account for ${member.name} deleted.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="card" style={{ marginBottom: 22 }}>
      <div className="card-header">
        <div>
          <h2 className="card-title">Staff Management</h2>
          <p className="card-subtitle">Create staff accounts and assign them to a department.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={16} />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleCreate}>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="staff-name">Full name</label>
            <input
              id="staff-name"
              className="input"
              autoComplete="name"
              minLength={2}
              required
              value={form.name}
              onChange={(event) => updateForm('name', event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="staff-email">Email</label>
            <input
              id="staff-email"
              type="email"
              className="input"
              autoComplete="email"
              required
              value={form.email}
              onChange={(event) => updateForm('email', event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="staff-phone">Phone (optional)</label>
            <input
              id="staff-phone"
              type="tel"
              className="input"
              autoComplete="tel"
              value={form.phone}
              onChange={(event) => updateForm('phone', event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="staff-password">Temporary password</label>
            <input
              id="staff-password"
              type="password"
              className="input"
              autoComplete="new-password"
              minLength={6}
              required
              value={form.password}
              onChange={(event) => updateForm('password', event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="staff-department">Department</label>
            <select
              id="staff-department"
              className="select"
              required
              value={form.department_id}
              onChange={(event) => updateForm('department_id', event.target.value)}
            >
              <option value="">Select a department</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>{department.name}</option>
              ))}
            </select>
          </div>
        </div>
        <button className="btn btn-primary" type="submit" disabled={saving || !departments.length}>
          <UserPlus size={15} />
          {saving ? 'Creating…' : 'Add Staff'}
        </button>
      </form>

      <div className="table-wrap" style={{ marginTop: 22 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Department</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>Loading staff…</td></tr>
            ) : staff.length === 0 ? (
              <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>No staff accounts found.</td></tr>
            ) : staff.map((member) => (
              <tr key={member.id}>
                <td>{member.name}</td>
                <td>{member.email}</td>
                <td>{member.department_name || 'Unassigned'}</td>
                <td>
                  <button
                    className="btn btn-danger-outline btn-sm"
                    type="button"
                    disabled={deletingId === member.id}
                    onClick={() => handleDelete(member)}
                  >
                    <Trash2 size={14} />
                    {deletingId === member.id ? 'Deleting…' : 'Delete'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
