import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ReactFlow, Background, Controls, MiniMap, Position } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useResource } from '../hooks/useResource';
import { Heading, Loading, ErrorNotice, Empty, label } from '../components/UI';
import { layoutGraph } from './graphLayout';

export default function Graph() {
  const { data, loading, error } = useResource('/graph');
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [showUnlinked, setShowUnlinked] = useState(false);
  const [selectedLink, setSelectedLink] = useState('');
  const graph = useMemo(
    () => (data ? layoutGraph(data, query, showUnlinked) : { nodes: [], links: [] }),
    [data, query, showUnlinked],
  );
  const nodes = graph.nodes.map(({ doc, x, y, match }) => ({
    id: doc._id,
    position: { x, y },
    sourcePosition: Position.Right,
    targetPosition: Position.Left,
    ariaLabel: doc.title,
    className: match ? 'connection-node connection-match' : 'connection-node',
    data: {
      label: (
        <div>
          <small>{label(doc.category)}</small>
          <Link to={'/documents/' + doc._id} onClick={(event) => event.stopPropagation()}>
            <strong title={doc.title}>{doc.title}</strong>
          </Link>
        </div>
      ),
    },
  }));
  const edges = graph.links.map(({ _id, source, target, relation }) => ({
    id: _id,
    source,
    target,
    ariaLabel: relation,
    label: _id === selectedLink || graph.links.length <= 5 ? relation : undefined,
    type: 'smoothstep',
    style: { stroke: _id === selectedLink ? '#10382e' : '#608678', strokeWidth: 1.6 },
    labelStyle: { fill: '#304c40', fontSize: 11 },
  }));

  if (loading) return <Loading />;
  if (error) return <ErrorNotice message={error} />;
  return (
    <>
      <Heading title="Document connections">
        Search by title, document ID, or category. Matches keep their direct connections. Select a
        record to open it or a line to see the relationship.
      </Heading>
      <div className="toolbar">
        <input
          placeholder="Find a record…"
          aria-label="Filter graph records"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedLink('');
          }}
        />
        {data?.links.length > 0 && (
          <label className="graph-unlinked">
            <input
              type="checkbox"
              checked={showUnlinked}
              onChange={(e) => setShowUnlinked(e.target.checked)}
            />
            Include unlinked records
          </label>
        )}
        <span aria-live="polite">
          {nodes.length} {nodes.length === 1 ? 'record' : 'records'} · {edges.length}{' '}
          {edges.length === 1 ? 'connection' : 'connections'}
        </span>
      </div>
      {nodes.length ? (
        <div className="graph panel">
          <ReactFlow
            key={nodes.map(({ id }) => id).join(',')}
            nodes={nodes}
            edges={edges}
            onNodeClick={(_, node) => navigate('/documents/' + node.id)}
            onEdgeClick={(_, edge) => setSelectedLink(edge.id)}
            onPaneClick={() => setSelectedLink('')}
            fitView
            fitViewOptions={{ padding: 0.15, maxZoom: 1.15 }}
            nodesDraggable={false}
            nodesConnectable={false}
            panOnScroll
          >
            <Background color="#c0c9c3" gap={24} />
            <Controls showInteractive={false} />
            <MiniMap
              nodeColor={(node) =>
                node.className.includes('connection-match') ? '#b66b2a' : '#1b4d3e'
              }
            />
          </ReactFlow>
        </div>
      ) : (
        <Empty
          title={query.trim() ? 'No matching records' : 'No records to connect yet'}
          text={
            query.trim()
              ? 'Try another title, document ID, or category.'
              : 'Upload and review documents, then connect related records from the viewer.'
          }
        />
      )}
    </>
  );
}
