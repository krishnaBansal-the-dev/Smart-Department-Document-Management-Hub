import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Archive, RotateCcw, Upload, Check, Trash2, Cloud, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useResource } from '../hooks/useResource';
import { Heading, ErrorNotice, Loading, Status, Field } from '../components/UI';
import ScanViewer from '../components/ScanViewer';
import VersionTimeline from '../components/VersionTimeline';
import RelatedDocuments from '../components/RelatedDocuments';
export default function Viewer() {
  const { id } = useParams(),
    navigate = useNavigate(),
    { user } = useAuth(),
    { data: doc, loading, error, reload } = useResource('/documents/' + id),
    { data: workspace } = useResource('/workspace');
  const writer = ['Admin', 'Staff', 'Faculty'].includes(user.role);
  const [versions, setVersions] = useState([]),
    [selected, setSelected] = useState(''),
    [fields, setFields] = useState({}),
    [metadataInput, setMetadataInput] = useState({}),
    [text, setText] = useState(''),
    [students, setStudents] = useState([]),
    [timeline, setTimeline] = useState([]),
    [tab, setTab] = useState('details'),
    [failure, setFailure] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const picker = useRef();
  useEffect(() => {
    setSelected('');
  }, [id]);
  useEffect(() => {
    if (!doc) return;
    setMetadataInput({});
    setFields({
      title: doc.title,
      category: doc.category,
      studentIds: doc.studentIds || [],
      metadata: doc.metadata || {},
    });
    api('/documents/' + id + '/versions')
      .then((list) => {
        setVersions(list);
        setSelected((old) => (list.some((v) => v._id === old) ? old : list[0]?._id || ''));
      })
      .catch((e) => setFailure(e.message));
    if (writer) {
      api('/students')
        .then(setStudents)
        .catch((e) => setFailure(e.message));
      api('/documents/' + id + '/timeline')
        .then(setTimeline)
        .catch((e) => setFailure(e.message));
    }
  }, [doc, id, writer]);
  useEffect(() => {
    if (!selected || !doc) return;
    let cancelled = false;
    setMetadataInput({});
    const documentVersion = doc.currentVersionId || versions.at(-1)?._id;
    api('/documents/' + id + '/text/' + selected)
      .then((v) => {
        if (cancelled) return;
        setText(v.text);
        if (writer)
          setFields((old) => ({
            ...old,
            category: selected === documentVersion ? doc.category : v.category || doc.category,
            metadata: (selected === documentVersion ? doc.metadata : v.metadata) || {},
          }));
      })
      .catch((e) => {
        if (!cancelled) setFailure(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id, selected]);
  const version = versions.find((v) => v._id === selected);
  const category = workspace?.categories.find((item) => item.id === fields.category);
  function update(key, value) {
    setFields((old) => ({ ...old, [key]: value }));
  }
  function metadata(key, value) {
    setMetadataInput((old) => ({ ...old, [key]: value }));
    setFields((old) => ({
      ...old,
      metadata: {
        ...old.metadata,
        [key]: value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
    }));
  }
  async function action(fn) {
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await fn();
      reload();
    } catch (e) {
      setFailure(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    const saved = await api('/documents/' + id, {
      method: 'PATCH',
      body: { ...fields, revision: doc.revision },
    });
    setNotice('Details saved. Approve the selected version when you have verified the record.');
    return saved;
  }
  async function approve() {
    const saved = await save();
    await api('/documents/' + id + '/approve/' + selected, {
      method: 'POST',
      body: { revision: saved.revision },
    });
    setNotice('Verified and filed. Allowed users can now access this record.');
  }
  async function upload(file) {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    await api('/documents/' + id + '/versions', { method: 'POST', body });
    setNotice('New version queued. Refresh when processing finishes.');
  }
  if (loading) return <Loading />;
  if (error)
    return (
      <>
        <ErrorNotice message={error} />
        <Link to="/documents">Back to documents</Link>
      </>
    );
  return (
    <>
      <Link className="breadcrumb" to="/documents">
        Document library / Record
      </Link>
      <Heading
        title={doc.title}
        actions={
          <>
            <Status value={doc.status} />
            {writer && (
              <button
                disabled={busy}
                onClick={() =>
                  action(() =>
                    api(
                      '/documents/' +
                        id +
                        '/' +
                        (doc.status === 'archived' ? 'restore' : 'archive'),
                      { method: 'POST' },
                    ),
                  )
                }
              >
                {doc.status === 'archived' ? <RotateCcw size={16} /> : <Archive size={16} />}{' '}
                {doc.status === 'archived' ? 'Restore' : 'Archive'}
              </button>
            )}
          </>
        }
      />
      <ErrorNotice message={failure} />
      {notice && (
        <div className="notice success" role="status">
          {notice}
        </div>
      )}
      <div className="viewer-grid">
        {version ? (
          <ScanViewer key={version._id} documentId={id} version={version} />
        ) : (
          <div className="empty">No available file versions.</div>
        )}
        <section className="panel details-panel">
          <div className="tabs">
            {['details', 'text', ...(writer ? ['history'] : []), 'related'].map((t) => (
              <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          {tab === 'details' && (
            <div className="detail-content">
              <div className="detail-title">
                <h2>Extracted details</h2>
                {version && <Status value={version.state} />}
              </div>
              {Number.isFinite(version?.confidence) && (
                <p className="muted">
                  OCR confidence {Math.round(version.confidence)}%
                  {version.confidence < 80 ? ' · Needs careful review' : ''}
                </p>
              )}
              {version?.error && <ErrorNotice message={version.error} />}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  action(save);
                }}
              >
                <fieldset disabled={!writer || busy}>
                  <Field
                    label="Document title"
                    value={fields.title || ''}
                    onChange={(e) => update('title', e.target.value)}
                    required
                  />
                  <Field label="Category">
                    <select
                      value={fields.category || ''}
                      onChange={(e) => update('category', e.target.value)}
                    >
                      {['Faculty', 'Department', 'Students'].map((group) => {
                        const choices = workspace?.categories.filter(
                          (item) => item.group === group,
                        );
                        if (!choices?.length) return null;
                        return (
                          <optgroup key={group} label={group}>
                            {choices.map((choice) => (
                              <option key={choice.id} value={choice.id}>
                                {choice.label}
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                  </Field>
                  {[
                    ['names', 'Names (faculty, inventors, or other people listed)'],
                    ['facultyIds', 'Faculty IDs'],
                    ['dates', 'Dates (YYYY-MM-DD)'],
                    ['rollNumbers', 'Roll numbers / student IDs'],
                    ['patentNumbers', 'Patent / application numbers'],
                    ['referenceNumbers', 'Reference numbers'],
                    ['amounts', 'Grant amounts'],
                  ].map(([key, title]) => (
                    <Field
                      key={key}
                      label={title}
                      value={metadataInput[key] ?? (fields.metadata?.[key] || []).join(', ')}
                      onChange={(e) => metadata(key, e.target.value)}
                      placeholder="Separate multiple values with commas"
                    />
                  ))}
                  {writer && (category?.studentVisible || Boolean(fields.studentIds?.length)) && (
                    <Field label="Student ownership">
                      <select
                        multiple
                        aria-label="Assign students"
                        value={fields.studentIds || []}
                        onChange={(e) =>
                          update(
                            'studentIds',
                            Array.from(e.target.selectedOptions, (o) => o.value),
                          )
                        }
                      >
                        {students.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.name} {s.rollNo ? '(' + s.rollNo + ')' : ''}
                          </option>
                        ))}
                      </select>
                      <small>Hold Ctrl or Command to select multiple students.</small>
                    </Field>
                  )}
                  {writer && (
                    <div className="actions">
                      <button type="submit">Save details</button>
                      <button
                        type="button"
                        className="primary"
                        disabled={
                          !version ||
                          !['ready', 'needs_review'].includes(version.state) ||
                          doc.status === 'archived'
                        }
                        onClick={() => action(approve)}
                      >
                        <Check size={16} /> Approve & file
                      </button>
                    </div>
                  )}
                </fieldset>
              </form>
              {writer && (
                <>
                  <div className="rule" />
                  <h3>File management</h3>
                  <div className="actions wrap">
                    <button disabled={busy} onClick={() => picker.current.click()}>
                      <Upload size={16} /> Upload new version
                    </button>
                    <button disabled={busy} onClick={reload}>
                      <RefreshCw size={16} /> Refresh
                    </button>
                    {version && ['queued', 'failed'].includes(version.state) && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          action(() =>
                            api('/documents/' + id + '/retry/' + selected, { method: 'POST' }),
                          )
                        }
                      >
                        Retry processing
                      </button>
                    )}
                  </div>
                  <input
                    type="file"
                    className="sr-only"
                    ref={picker}
                    accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
                    onChange={(e) => {
                      action(() => upload(e.target.files[0]));
                      e.target.value = '';
                    }}
                  />
                  {user.role === 'Admin' && (
                    <>
                      <div className="rule" />
                      <button
                        disabled={
                          busy ||
                          !workspace?.cloudEnabled ||
                          !version ||
                          selected === doc.currentVersionId ||
                          ['ufm', 'faculty-evaluation'].includes(doc.category)
                        }
                        onClick={() => {
                          if (
                            confirm(
                              'I have reviewed this entire file and confirm it is non-sensitive. Send it to the configured cloud OCR provider?',
                            )
                          )
                            action(() =>
                              api('/documents/' + id + '/cloud-ocr/' + selected, {
                                method: 'POST',
                                body: { confirmNonSensitive: true },
                              }),
                            );
                        }}
                      >
                        <Cloud size={16} /> Run approved cloud OCR
                      </button>
                      {!workspace?.cloudEnabled && (
                        <small className="muted">Cloud OCR is disabled in this deployment.</small>
                      )}
                      <div className="danger-zone">
                        <h3>Permanent deletion</h3>
                        <p>Deletion preserves the audit event. This cannot be undone.</p>
                        <div className="actions wrap">
                          <button
                            className="danger"
                            disabled={busy || !version}
                            onClick={() => {
                              if (confirm('Permanently delete this file version?'))
                                action(() =>
                                  api('/documents/' + id + '/versions/' + selected, {
                                    method: 'DELETE',
                                  }),
                                );
                            }}
                          >
                            Delete selected version
                          </button>
                          <button
                            className="danger"
                            disabled={busy}
                            onClick={() => {
                              if (confirm('Permanently delete this document and every version?'))
                                action(async () => {
                                  await api('/documents/' + id, { method: 'DELETE' });
                                  navigate('/documents');
                                });
                            }}
                          >
                            <Trash2 size={15} /> Delete record
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
          {tab === 'text' && (
            <div className="detail-content">
              <h2>Read from the scan</h2>
              <p className="muted">Compare the extracted text with the original before approval.</p>
              <pre className="ocr-text">
                {text || 'Text is not available yet. Refresh after processing.'}
              </pre>
            </div>
          )}
          {tab === 'history' && (
            <div className="detail-content">
              <VersionTimeline
                versions={versions}
                selected={selected}
                onSelect={setSelected}
                current={doc.currentVersionId}
                timeline={timeline}
              />
            </div>
          )}
          {tab === 'related' && (
            <div className="detail-content">
              <RelatedDocuments
                documentId={id}
                editable={writer}
                documents={workspace?.documents || []}
              />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
