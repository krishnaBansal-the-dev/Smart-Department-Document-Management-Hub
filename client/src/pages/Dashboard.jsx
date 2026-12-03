import { Link } from 'react-router-dom';
import { Files, FolderCheck, ClipboardList, Archive, ChevronRight } from 'lucide-react';
import { useResource } from '../hooks/useResource';
import { useAuth } from '../AuthContext';
import { Heading, Loading, ErrorNotice, DocumentTable, UploadLink } from '../components/UI';
export default function Dashboard() {
  const { data, loading, error } = useResource('/workspace'),
    { user } = useAuth();
  if (loading) return <Loading />;
  if (error) return <ErrorNotice message={error} />;
  const docs = data.documents,
    review = docs.filter(
      (d) =>
        d.status !== 'archived' &&
        (d.status === 'restricted' || d.latestVersion?.state === 'needs_review'),
    ),
    writer = ['Admin', 'Faculty', 'Staff'].includes(user.role);
  return (
    <>
      <Heading
        eyebrow="Your department, in order"
        title={'Welcome back, ' + user.name.split(' ')[0] + '.'}
        actions={writer && <UploadLink />}
      >
        A clear view of what’s filed, what’s new, and what needs your attention.
      </Heading>
      <div className="stats">
        {[
          [Files, 'Total documents', docs.length],
          [FolderCheck, 'Published records', docs.filter((d) => d.status === 'published').length],
          [ClipboardList, 'Needs review', review.length],
          [Archive, 'Archived', docs.filter((d) => d.status === 'archived').length],
        ].map(([Icon, title, value]) => (
          <div className="stat" key={title}>
            <div>
              <span>{title}</span>
              <Icon size={19} />
            </div>
            <strong>{value.toLocaleString()}</strong>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <h2>Recently filed</h2>
            <Link to="/documents">View library</Link>
          </div>
          <DocumentTable
            documents={docs.filter((d) => d.status !== 'archived').slice(0, 6)}
            categories={data.categories}
          />
        </section>
        <aside className="panel review-card">
          <div className="panel-heading">
            <h2>On your desk</h2>
            <ClipboardList size={19} />
          </div>
          {writer ? (
            <>
              <div className="review-number">
                {review.length}
                <span>documents to review</span>
              </div>
              <p>Check extracted details and give each record its right place.</p>
              <Link className="button" to="/review">
                Open review queue <ChevronRight size={16} />
              </Link>
            </>
          ) : (
            <p>Browse published department records from your library.</p>
          )}
          <div className="rule" />
          <h3>Browse by collection</h3>
          {['Faculty', 'Department', 'Students'].map((group) => (
            <Link className="collection-link" key={group} to={'/documents?group=' + group}>
              {group}
              <span>
                {
                  docs.filter(
                    (d) => data.categories.find((c) => c.id === d.category)?.group === group,
                  ).length
                }
              </span>
            </Link>
          ))}
        </aside>
      </div>
    </>
  );
}
