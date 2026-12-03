import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useResource } from '../hooks/useResource';
import { Heading, ErrorNotice, Loading, Field, Status } from '../components/UI';
const roles = ['Admin', 'Faculty', 'Staff', 'Viewer', 'Student'];
export default function Users() {
  const { data, loading, error, reload } = useResource('/users'),
    { user } = useAuth(),
    [open, setOpen] = useState(false),
    [failure, setFailure] = useState(''),
    [busy, setBusy] = useState(false),
    [q, setQ] = useState('');
  async function create(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      await api('/users', { method: 'POST', body });
      setOpen(false);
      reload();
    } catch (e) {
      setFailure(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function update(id, body) {
    try {
      await api('/users/' + id, { method: 'PATCH', body });
      reload();
    } catch (e) {
      setFailure(e.message);
    }
  }
  if (loading) return <Loading />;
  return (
    <>
      <Heading
        eyebrow="People and permissions"
        title="The right access, for everyone."
        actions={
          <button className="primary" onClick={() => setOpen(true)}>
            <UserPlus size={17} /> Add person
          </button>
        }
      >
        Manage department accounts and student identities.
      </Heading>
      <ErrorNotice message={error || failure} />
      {open && (
        <section className="panel user-form">
          <h2>Add a department account</h2>
          <form onSubmit={create}>
            <div className="form-grid">
              <Field label="Full name" name="name" required />
              <Field label="Email address" name="email" type="email" required />
              <Field label="Role">
                <select name="role">
                  {roles.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </Field>
              <Field label="Roll number (students)" name="rollNo" />
              <Field
                label="Initial password"
                name="password"
                type="password"
                minLength={12}
                required
                autoComplete="new-password"
              />
            </div>
            <div className="actions">
              <button disabled={busy} className="primary">
                Create account
              </button>
              <button type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}
      <div className="toolbar">
        <input
          placeholder="Find a person…"
          aria-label="Search users"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <span>{data?.length || 0} accounts</span>
      </div>
      <div className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Person</th>
              <th>Roll number</th>
              <th>Role</th>
              <th>Access</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {data
              ?.filter((p) =>
                (p.name + ' ' + p.email + ' ' + p.rollNo).toLowerCase().includes(q.toLowerCase()),
              )
              .map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <small>{p.email}</small>
                  </td>
                  <td className="mono">{p.rollNo || '—'}</td>
                  <td>
                    <select
                      aria-label={'Role for ' + p.name}
                      value={p.role}
                      disabled={p.id === user.id}
                      onChange={(e) => {
                        if (confirm('Change role and end active sessions for ' + p.name + '?'))
                          update(p.id, { role: e.target.value });
                      }}
                    >
                      {roles.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <Status value={p.isActive ? 'active' : 'disabled'} />
                  </td>
                  <td>
                    <button
                      disabled={p.id === user.id}
                      onClick={() => {
                        if (confirm((p.isActive ? 'Disable' : 'Enable') + ' this account?'))
                          update(p.id, { isActive: !p.isActive });
                      }}
                    >
                      {p.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
