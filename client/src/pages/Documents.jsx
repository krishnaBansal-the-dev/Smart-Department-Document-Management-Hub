import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, RefreshCw } from 'lucide-react';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../AuthContext';
import { Heading, Loading, ErrorNotice, DocumentTable, UploadLink, Empty } from '../components/UI';
export default function Documents({ mode = 'library' }) {
  const { data, loading, error, reload } = useResource('/workspace'),
    { user } = useAuth(),
    [params] = useSearchParams(),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState(''),
    [page, setPage] = useState(1);
  if (loading) return <Loading />;
  if (error) return <ErrorNotice message={error} />;
  const writer = ['Admin', 'Staff', 'Faculty'].includes(user.role),
    student = user.role === 'Student';
  const docs = data.documents
    .filter((d) =>
      mode === 'archive'
        ? d.status === 'archived'
        : mode === 'review'
          ? d.status !== 'archived' &&
            (d.status === 'restricted' || d.latestVersion?.state === 'needs_review')
          : d.status !== 'archived',
    )
    .filter(
      (d) =>
        (!category || d.category === category) &&
        d.title.toLowerCase().includes(query.toLowerCase()) &&
        (!params.get('group') ||
          data.categories.find((c) => c.id === d.category)?.group === params.get('group')),
    );
  const title =
    mode === 'archive'
      ? 'The archive'
      : mode === 'review'
        ? 'A second pair of eyes.'
        : student
          ? 'My documents'
          : 'The document library';
  return (
    <>
      <Heading
        eyebrow={student ? 'Your academic record' : 'Department collections'}
        title={title}
        actions={
          writer && mode === 'library' ? (
            <UploadLink />
          ) : (
            <button onClick={reload}>
              <RefreshCw size={16} /> Refresh
            </button>
          )
        }
      >
        {mode === 'review'
          ? 'Verify the details, assign ownership, and approve each record.'
          : mode === 'archive'
            ? 'Stored safely. Restore any record when it is needed again.'
            : student
              ? 'Your internships, scholarships, and projects, all in one place.'
              : 'Every record has a place. Find yours here.'}
      </Heading>
      <div className="toolbar">
        <label className="search-input">
          <Search size={18} />
          <input
            aria-label="Filter by title"
            placeholder="Filter documents by title…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All categories</option>
          {data.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <span className="muted">{docs.length} records</span>
      </div>
      <section className="panel">
        <DocumentTable
          documents={docs.slice((page - 1) * 15, page * 15)}
          categories={data.categories}
        />
      </section>
      <div className="pagination">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {page} of {Math.max(1, Math.ceil(docs.length / 15))}
        </span>
        <button disabled={page * 15 >= docs.length} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    </>
  );
}
