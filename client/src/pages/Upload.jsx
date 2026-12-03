import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { UploadCloud, Files, ShieldCheck, X, FileText } from 'lucide-react';
import { api } from '../api';
import { Heading, ErrorNotice, Status } from '../components/UI';

const finished = (state) => ['ready', 'needs_review', 'failed'].includes(state);

export default function Upload() {
  const [files, setFiles] = useState([]),
    [results, setResults] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [drag, setDrag] = useState(false);
  const picker = useRef();
  function add(list) {
    const incoming = Array.from(list);
    if (incoming.some((f) => f.size > 20 * 1024 * 1024)) {
      setError('Each file must be 20 MB or smaller.');
      return;
    }
    setFiles((old) => [...old, ...incoming].slice(0, 10));
    setError('');
  }
  async function submit() {
    setBusy(true);
    setError('');
    const body = new FormData();
    files.forEach((f) => body.append('files', f));
    try {
      const rows = await api('/uploads', { method: 'POST', body });
      setResults(rows);
      setFiles([]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const running = results.filter((r) => r.jobId && !finished(r.state));
    if (!running.length) return;
    const sources = running.map((row) => {
      const source = new EventSource('/api/jobs/' + row.jobId + '/events');
      source.onmessage = (e) => {
        const status = JSON.parse(e.data);
        setResults((old) => old.map((r) => (r.jobId === row.jobId ? { ...r, ...status } : r)));
        if (finished(status.state)) source.close();
      };
      source.onerror = () => source.close();
      return source;
    });
    const timer = setInterval(async () => {
      for (const row of running) {
        try {
          const status = await api('/jobs/' + row.jobId);
          setResults((old) => old.map((r) => (r.jobId === row.jobId ? { ...r, ...status } : r)));
        } catch {}
      }
    }, 4000);
    return () => {
      sources.forEach((s) => s.close());
      clearInterval(timer);
    };
  }, [results.map((r) => r.jobId + ':' + r.state).join(',')]);
  return (
    <>
      <Heading eyebrow="From paper to possibility" title="Bring your documents in.">
        Drop a batch of scans. We’ll read the text and prepare the details for your review.
      </Heading>
      <ErrorNotice message={error} />
      <div className="upload-grid">
        <section>
          <div
            className={'dropzone ' + (drag ? 'drag' : '')}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              add(e.dataTransfer.files);
            }}
          >
            <span className="upload-symbol">
              <UploadCloud size={38} />
            </span>
            <h2>Drop your scans here</h2>
            <p>PDF, PNG, JPG, TIFF or WebP</p>
            <button onClick={() => picker.current.click()}>Browse files</button>
            <small>Up to 10 files per batch · 20 MB each · 50 pages per file</small>
            <input
              ref={picker}
              className="sr-only"
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
              aria-label="Choose scans"
              onChange={(e) => {
                add(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
          {files.length > 0 && (
            <section className="panel file-list">
              {files.map((file, i) => (
                <div className="file-row" key={i}>
                  <FileText size={19} />
                  <div>
                    {file.name}
                    <small>{(file.size / 1024 / 1024).toFixed(2)} MB</small>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={'Remove ' + file.name}
                    onClick={() => setFiles(files.filter((_, n) => n !== i))}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
              <button className="primary" disabled={busy} onClick={submit}>
                {busy ? 'Uploading…' : 'Upload ' + files.length + ' scans'}
              </button>
            </section>
          )}
          {results.length > 0 && (
            <section className="panel file-list">
              <div className="panel-heading">
                <h2>Upload results</h2>
                <span>
                  {results.length} {results.length === 1 ? 'file' : 'files'}
                </span>
              </div>
              {results.map((row, i) => (
                <div className="file-row" key={i}>
                  <FileText size={19} />
                  <div>
                    {row.filename}
                    <small>
                      {row.duplicate
                        ? 'This file already exists in your archive.'
                        : row.adminReviewRequired
                          ? 'File received. An administrator must review it before you can open it.'
                          : row.error ||
                            (row.state === 'needs_review'
                              ? 'Open the document to review its details.'
                              : 'Text extraction and classification')}
                    </small>
                    {row.documentId &&
                      !row.adminReviewRequired &&
                      (row.duplicate || finished(row.state)) && (
                        <Link to={'/documents/' + row.documentId}>Open document</Link>
                      )}
                  </div>
                  <Status value={row.duplicate ? 'duplicate' : row.error ? 'failed' : row.state} />
                </div>
              ))}
            </section>
          )}
        </section>
        <aside className="panel upload-aside">
          <ShieldCheck size={26} />
          <h2>Your records stay yours.</h2>
          <p>
            Scans are read locally with Tesseract. Sensitive documents remain private while staff
            verify their details.
          </p>
          <div className="rule" />
          <h3>A clear path to filing</h3>
          <ol className="steps">
            <li>Upload your scans</li>
            <li>Read and sort automatically</li>
            <li>Review uncertain details</li>
            <li>Approve and file</li>
          </ol>
          <div className="notice">
            Cloud OCR is available from a document’s review page when an administrator approves it
            as non-sensitive.
          </div>
        </aside>
      </div>
    </>
  );
}
