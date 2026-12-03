import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReactFlow, Background, Controls, MiniMap } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useResource } from '../hooks/useResource';
import { Heading, Loading, ErrorNotice, Empty, label } from '../components/UI';
export default function Graph() {
  const { data, loading, error } = useResource('/graph'),
    navigate = useNavigate(),
    [query, setQuery] = useState('');
  const graph = useMemo(() => {
    if (!data) return { nodes: [], edges: [] };
    const list = data.nodes.filter((d) => d.title.toLowerCase().includes(query.toLowerCase()));
    const ids = new Set(list.map((d) => d._id));
    return {
      nodes: list.map((d, i) => ({
        id: d._id,
        position: { x: (i % 4) * 300, y: Math.floor(i / 4) * 150 },
        data: {
          label: (
            <div>
              <small>{label(d.category)}</small>
              <strong>{d.title}</strong>
            </div>
          ),
        },
        style: {
          background: '#fff',
          border: '1px solid #a5b7ac',
          borderRadius: 4,
          width: 240,
          padding: 16,
          color: '#003629',
        },
      })),
      edges: data.links
        .filter((l) => ids.has(l.source) && ids.has(l.target))
        .map((l) => ({
          id: l._id,
          source: l.source,
          target: l.target,
          label: l.relation,
          type: 'smoothstep',
          style: { stroke: '#1b4d3e' },
          labelStyle: { fill: '#404945', fontSize: 12 },
        })),
    };
  }, [data, query]);
  if (loading) return <Loading />;
  if (error) return <ErrorNotice message={error} />;
  return (
    <>
      <Heading eyebrow="The bigger picture" title="Records with a story.">
        Explore the connections between grants, projects, papers, and students. Select a record to
        open it.
      </Heading>
      <div className="toolbar">
        <input
          placeholder="Filter records…"
          aria-label="Filter graph records"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <span>
          {graph.nodes.length} records · {graph.edges.length} connections
        </span>
      </div>
      {graph.nodes.length ? (
        <div className="graph panel">
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            onNodeClick={(_, node) => navigate('/documents/' + node.id)}
            fitView
            nodesDraggable
            panOnScroll
          >
            <Background color="#c0c9c3" gap={24} />
            <Controls />
            <MiniMap nodeColor="#1b4d3e" />
          </ReactFlow>
        </div>
      ) : (
        <Empty
          title="No records to connect yet"
          text="Upload and review documents, then connect related records from the viewer."
        />
      )}
    </>
  );
}
