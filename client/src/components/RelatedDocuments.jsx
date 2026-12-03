import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useResource } from '../hooks/useResource';
import { ErrorNotice, Loading } from './UI';
export default function RelatedDocuments({ documentId, editable, documents = [] }) {
  const { data, loading, error, reload } = useResource('/documents/' + documentId + '/links'),
    [target, setTarget] = useState(''),
    [relation, setRelation] = useState('related'),
    [failure, setFailure] = useState('');
  async function add(e) {
    e.preventDefault();
    try {
      await api('/documents/' + documentId + '/links', {
        method: 'POST',
        body: { target, relation },
      });
      setTarget('');
      reload();
    } catch (e) {
      setFailure(e.message);
    }
  }
  return (
    <section className="related">
      <h2>Related documents</h2>
      <ErrorNotice message={error || failure} />
      {loading ? (
        <Loading />
      ) : data?.length ? (
        data.map((link) => (
          <div className="related-row" key={link.id}>
            <Link to={'/documents/' + link.document._id}>
              {link.document.title}
              <small>{link.relation}</small>
            </Link>
            {editable && (
              <button
                onClick={async () => {
                  if (!confirm('Remove this relationship?')) return;
                  try {
                    await api('/documents/' + documentId + '/links/' + link.id, {
                      method: 'DELETE',
                    });
                    reload();
                  } catch (e) {
                    setFailure(e.message);
                  }
                }}
              >
                Remove
              </button>
            )}
          </div>
        ))
      ) : (
        <p className="muted">No connected records yet.</p>
      )}
      {editable && (
        <form className="stack" onSubmit={add}>
          <label>
            Connect a record
            <select required value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Choose a document</option>
              {documents
                .filter((d) => d._id !== documentId)
                .map((d) => (
                  <option value={d._id} key={d._id}>
                    {d.title}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Relationship
            <input
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              required
              maxLength={100}
            />
          </label>
          <button disabled={!target}>Add relationship</button>
        </form>
      )}
    </section>
  );
}
