import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search as SearchIcon, Download, SlidersHorizontal } from 'lucide-react';
import { api, download } from '../api';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../AuthContext';
import { Heading, ErrorNotice, Loading, Empty, Status, formatDate } from '../components/UI';
function Highlight({ text, term }) {
  if (!term) return text;
  const at = text.toLowerCase().indexOf(term.toLowerCase());
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + term.length)}</mark>
      {text.slice(at + term.length)}
    </>
  );
}
export default function Search() {
  const { user } = useAuth(),
    { data: categories } = useResource('/categories');
  const [form, setForm] = useState({ q: '', mode: 'keyword', category: '', from: '', to: '' }),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [last, setLast] = useState('');
  function field(key, value) {
    setForm({ ...form, [key]: value });
  }
  async function search(e, page = 1) {
    e?.preventDefault();
    setError('');
    setBusy(true);
    const query = new URLSearchParams({ ...form, page });
    try {
      setResult(await api('/search?' + query));
      setLast(query.toString());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading eyebrow="Find the right record" title="A good archive remembers.">
        Search what’s on the page, not just what’s in the filename.
      </Heading>
      <form className="panel search-panel" onSubmit={search}>
        <div className="search-main">
          <SearchIcon />
          <input
            aria-label="Search query"
            placeholder="A name, roll number, reference or August 2025…"
            value={form.q}
            onChange={(e) => field('q', e.target.value)}
          />
          <button className="primary" disabled={busy}>
            Search archive
          </button>
        </div>
        <div className="search-options">
          <div className="segmented" aria-label="Search mode">
            {['keyword', 'semantic', 'hybrid'].map((mode) => (
              <button
                type="button"
                className={form.mode === mode ? 'active' : ''}
                onClick={() => field('mode', mode)}
                key={mode}
              >
                {mode === 'semantic' ? 'Meaning' : mode[0].toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
          <label>
            Category
            <select value={form.category} onChange={(e) => field('category', e.target.value)}>
              <option value="">All categories</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <input type="date" value={form.from} onChange={(e) => field('from', e.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={form.to} onChange={(e) => field('to', e.target.value)} />
          </label>
        </div>
      </form>
      <ErrorNotice message={error} />
      {busy ? (
        <Loading />
      ) : result ? (
        <>
          <div className="result-heading">
            <h2>{result.total} matching records</h2>
            {['Admin', 'Staff', 'Faculty'].includes(user.role) && (
              <button
                onClick={() =>
                  download('/search?' + last + '&format=csv', 'folio-search.csv').catch((e) =>
                    setError(e.message),
                  )
                }
              >
                <Download size={16} /> Export CSV
              </button>
            )}
          </div>
          {!result.results.length ? (
            <Empty
              title="No matching records"
              text="Try a broader phrase or a different date range."
            />
          ) : (
            <div className="search-results">
              {result.results.map((doc) => (
                <article className="panel result" key={doc.id}>
                  <div>
                    <Status value={doc.category} />
                    <span className="mono">{formatDate(doc.updatedAt)}</span>
                  </div>
                  <Link to={'/documents/' + doc.id}>
                    <h2>{doc.title}</h2>
                  </Link>
                  <p>
                    <Highlight text={doc.snippet} term={doc.match} />
                  </p>
                  <Link className="text-link" to={'/documents/' + doc.id}>
                    Open document
                  </Link>
                </article>
              ))}
            </div>
          )}
          <div className="pagination">
            <button disabled={result.page <= 1} onClick={() => search(null, result.page - 1)}>
              Previous
            </button>
            <span>
              Page {result.page} of {Math.max(1, result.pages)}
            </span>
            <button
              disabled={result.page >= result.pages}
              onClick={() => search(null, result.page + 1)}
            >
              Next
            </button>
          </div>
        </>
      ) : (
        <Empty
          title="Start with what you remember"
          text="Try a student’s roll number, a grant reference, or a date such as 14/08/2025."
        />
      )}
    </>
  );
}
