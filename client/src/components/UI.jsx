import { Link } from 'react-router-dom';
import { FileText, Upload, AlertCircle, LoaderCircle, FolderOpen } from 'lucide-react';
export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';
export const label = (value) =>
  String(value || '')
    .replaceAll('_', ' ')
    .replaceAll('-', ' ');
export function Status({ value }) {
  return <span className={'status ' + (value || '').replaceAll('_', '-')}>{label(value)}</span>;
}
export function ErrorNotice({ message }) {
  return message ? (
    <div className="notice error" role="alert">
      <AlertCircle size={18} />
      {message}
    </div>
  ) : null;
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" /> Loading your archive…
    </div>
  );
}
export function Empty({
  title = 'No documents here yet',
  text = 'Your documents will appear here when they are available.',
  action,
}) {
  return (
    <div className="empty">
      <FolderOpen size={36} />
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Heading({ eyebrow, title, children, actions }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {children && <p className="subtitle">{children}</p>}
      </div>
      <div className="actions">{actions}</div>
    </div>
  );
}
export function DocumentTable({ documents = [], categories = [] }) {
  if (!documents.length) return <Empty />;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Document</th>
            <th>Category</th>
            <th>Status</th>
            <th>Last updated</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {documents.map((doc) => (
            <tr key={doc._id}>
              <td>
                <Link className="document-link" to={'/documents/' + doc._id}>
                  <span className="file-icon">
                    <FileText size={20} />
                  </span>
                  <span>
                    {doc.title}
                    <small>{doc.latestVersion?.filename || 'Department record'}</small>
                  </span>
                </Link>
              </td>
              <td>{categories.find((c) => c.id === doc.category)?.label || label(doc.category)}</td>
              <td>
                <Status
                  value={
                    doc.latestVersion?.state === 'failed'
                      ? 'failed'
                      : doc.status === 'restricted'
                        ? doc.latestVersion?.state || 'needs_review'
                        : doc.status
                  }
                />
              </td>
              <td className="mono">{formatDate(doc.updatedAt)}</td>
              <td>
                <Link to={'/documents/' + doc._id} className="text-link">
                  Open
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function UploadLink() {
  return (
    <Link className="button primary" to="/upload">
      <Upload size={17} /> Upload scans
    </Link>
  );
}
export function Field({ label: caption, children, ...props }) {
  return (
    <label className="field">
      <span>{caption}</span>
      {children || <input {...props} />}
    </label>
  );
}
