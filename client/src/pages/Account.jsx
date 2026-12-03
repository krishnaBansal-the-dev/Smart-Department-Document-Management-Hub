import { useState } from 'react';
import { useAuth } from '../AuthContext';
import { api } from '../api';
import { Heading, Field, ErrorNotice, Status } from '../components/UI';
export default function Account() {
  const { user } = useAuth(),
    [error, setError] = useState(''),
    [success, setSuccess] = useState(''),
    [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (body.password !== body.confirm) {
      setError('The new passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('/account/password', { method: 'POST', body });
      setSuccess('Password updated. Other sessions have been signed out.');
      form.reset();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading title="Your account" eyebrow="Workspace settings">
        Your identity and sign-in details.
      </Heading>
      <div className="account-grid">
        <section className="panel user-form">
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          <Status value={user.role} />
          {user.rollNo && <p className="mono">Roll no. {user.rollNo}</p>}
          <p className="muted">
            Contact an administrator to update your name, role, or student identity.
          </p>
        </section>
        <section className="panel user-form">
          <h2>Change password</h2>
          <ErrorNotice message={error} />
          {success && (
            <div className="notice success" role="status">
              {success}
            </div>
          )}
          <form onSubmit={save}>
            <Field
              label="Current password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
            <Field
              label="New password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
            <Field
              label="Confirm new password"
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
            <button className="primary" disabled={busy}>
              Update password
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
