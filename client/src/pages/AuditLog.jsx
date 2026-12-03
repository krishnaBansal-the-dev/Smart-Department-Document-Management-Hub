import { useState } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { api, download } from '../api';
import { useResource } from '../hooks/useResource';
import { Heading, Loading, ErrorNotice, Status, formatDate, Empty } from '../components/UI';
export default function AuditLog() {
  const { data, loading, error, reload } = useResource('/audit'),
    [q, setQ] = useState(''),
    [action, setAction] = useState(''),
    [verification, setVerification] = useState(null),
    [failure, setFailure] = useState('');
  if (loading) return <Loading />;
  if (error) return <ErrorNotice message={error} />;
  const rows = data.filter(
    (r) =>
      (!action || r.action === action) && JSON.stringify(r).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <Heading
        eyebrow="Accountability, on record"
        title="Every action leaves a trace."
        actions={
          <button
            onClick={() =>
              download('/audit?format=csv', 'folio-audit.csv').catch((e) => setFailure(e.message))
            }
          >
            <Download size={16} /> Export audit CSV
          </button>
        }
      >
        Inspect who changed a record, what changed, and when.
      </Heading>
      <ErrorNotice message={failure} />
      <div className="integrity panel">
        <ShieldCheck />
        <div>
          <strong>Append-only application audit</strong>
          <p>
            {verification
              ? verification.valid
                ? 'Chain verified · ' +
                  verification.checked +
                  ' signed records · ' +
                  verification.legacy +
                  ' legacy records'
                : 'Integrity check failed at record ' + verification.brokenAt
              : 'Verify the hash chain to detect changes to recorded events.'}
          </p>
        </div>
        <button
          onClick={async () => {
            try {
              setVerification(await api('/audit/verify'));
            } catch (e) {
              setFailure(e.message);
            }
          }}
        >
          Verify integrity
        </button>
      </div>
      <div className="toolbar">
        <input
          placeholder="Search actor, record or event…"
          aria-label="Search audit events"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          aria-label="Filter audit action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        >
          <option value="">All actions</option>
          {[...new Set(data.map((r) => r.action))].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <button onClick={reload}>Refresh</button>
        <span>{rows.length} events</span>
      </div>
      <div className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Record & details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row._id}>
                <td className="mono">
                  {formatDate(row.createdAt)}
                  <small>{new Date(row.createdAt).toLocaleTimeString('en-IN')}</small>
                </td>
                <td>{row.actorName}</td>
                <td>
                  <Status value={row.action} />
                </td>
                <td>
                  <details>
                    <summary className="mono">{row.entityId.slice(0, 16)}…</summary>
                    <pre>{JSON.stringify(row.details, null, 2)}</pre>
                    <small className="mono">{row.rowHash || 'Legacy event'}</small>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty title="No matching events" />}
      </div>
      <p className="muted">
        Showing up to 1,000 recent events. Database administrators must protect storage and backups;
        hash verification detects changes but cannot prevent privileged rewriting.
      </p>
    </>
  );
}
