export function layoutGraph(data, query, showUnlinked) {
  const documents = new Map(data.nodes.map((doc) => [doc._id, doc]));
  const neighbors = new Map([...documents.keys()].map((id) => [id, new Set()]));
  for (const { source, target } of data.links) {
    if (!neighbors.has(source) || !neighbors.has(target)) continue;
    neighbors.get(source).add(target);
    neighbors.get(target).add(source);
  }

  const term = query.trim().toLowerCase();
  const matches = new Set(
    data.nodes
      .filter(({ title, category }) =>
        `${title} ${category.replaceAll('-', ' ')}`.toLowerCase().includes(term),
      )
      .map(({ _id }) => _id),
  );
  const visible = new Set();
  for (const id of matches) {
    if (term || showUnlinked || !data.links.length || neighbors.get(id).size) visible.add(id);
    if (term) for (const neighbor of neighbors.get(id)) visible.add(neighbor);
  }
  const links = data.links.filter(
    ({ source, target }) => visible.has(source) && visible.has(target),
  );
  const visibleNeighbors = new Map([...visible].map((id) => [id, []]));
  for (const { source, target } of links) {
    visibleNeighbors.get(source).push(target);
    visibleNeighbors.get(target).push(source);
  }

  const compare = (a, b) =>
    visibleNeighbors.get(b).length - visibleNeighbors.get(a).length ||
    documents.get(a).title.localeCompare(documents.get(b).title) ||
    a.localeCompare(b);
  const order = [...visible].sort(compare);
  const visited = new Set();
  const nodes = [];
  let offset = 0;
  let unlinked = 0;
  for (const root of order) {
    if (visited.has(root)) continue;
    visited.add(root);
    if (!visibleNeighbors.get(root).length) {
      const index = unlinked++;
      nodes.push({
        doc: documents.get(root),
        match: Boolean(term && matches.has(root)),
        x: (index % 4) * 290,
        y: offset + Math.floor(index / 4) * 122,
      });
      continue;
    }
    const queue = [root];
    for (const id of queue) {
      for (const other of visibleNeighbors.get(id).sort(compare)) {
        if (visited.has(other)) continue;
        visited.add(other);
        queue.push(other);
      }
    }
    queue.forEach((id, index) => {
      nodes.push({
        doc: documents.get(id),
        match: Boolean(term && matches.has(id)),
        x: (index % 4) * 290,
        y: offset + Math.floor(index / 4) * 122,
      });
    });
    offset += Math.ceil(queue.length / 4) * 122 + 74;
  }
  return { nodes, links };
}
