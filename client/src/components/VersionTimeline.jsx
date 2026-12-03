import { Status, formatDate } from './UI';
export default function VersionTimeline({ versions, selected, onSelect, current, timeline = [] }) {
  return (
    <div className="timeline">
      <h2>Version history</h2>
      {versions.map((v, i) => (
        <button
          className={'version-item ' + (selected === v._id ? 'selected' : '')}
          key={v._id}
          onClick={() => onSelect(v._id)}
        >
          <span>
            <strong>Version {versions.length - i}</strong>
            <small>
              {v.filename} · {formatDate(v.createdAt)}
            </small>
          </span>
          <Status value={current === v._id ? 'published' : v.state} />
        </button>
      ))}
      <h3>Record activity</h3>
      {timeline.length ? (
        timeline.map((event) => (
          <details key={event._id} className="event">
            <summary>
              {event.action.replaceAll('_', ' ').toLowerCase()}{' '}
              <small>
                {event.actorName} · {formatDate(event.createdAt)}
              </small>
            </summary>
            {event.details?.old && event.details?.new ? (
              <div className="diff">
                <div>
                  <strong>Before</strong>
                  <pre>{JSON.stringify(event.details.old, null, 2)}</pre>
                </div>
                <div>
                  <strong>After</strong>
                  <pre>{JSON.stringify(event.details.new, null, 2)}</pre>
                </div>
              </div>
            ) : (
              <pre>{JSON.stringify(event.details || {}, null, 2)}</pre>
            )}
          </details>
        ))
      ) : (
        <p className="muted">No recorded changes yet.</p>
      )}
    </div>
  );
}
