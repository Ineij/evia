import type { GraphData, KnowledgePath } from './GraphCanvas'
import type { Result, Sheet } from './Review'

export type Selection = { kind: 'node' | 'edge' | 'path' | 'paper'; id: string }
export function target(sheet: Sheet): Selection | undefined {
  switch (sheet.kind) {
    case 'node':
      return { kind: 'node', id: sheet.node.id }
    case 'edge':
      return { kind: 'edge', id: sheet.edge.id }
    case 'path':
      return { kind: 'path', id: sheet.path.id }
    case 'paper':
      return sheet
    case 'passage':
      return sheet.eid ? { kind: 'paper', id: sheet.eid } : undefined
  }
}

export function supported(graph: GraphData, paths: KnowledgePath[]) {
  const nodes = graph.nodes.filter((n) => ['Design_Element', 'Process', 'Outcome'].includes(n.label))
  const ids = new Set(nodes.map((n) => n.id))
  const edges = graph.edges.filter(
    (e) => ids.has(e.source) && ids.has(e.target) && e.sources?.some((s) => s.evidence_id),
  )
  const valid = paths.filter(
    (p) =>
      (p.path_type !== 'multi_hop_native' ||
        p.full_path_evidence_ids?.some((id) =>
          p.ordered_edge_ids.every(
            (edge, i) =>
              p.evidence_ids_by_hop[i]?.includes(id) &&
              edges.find((e) => e.id === edge)?.sources.some((s) => s.evidence_id === id),
          ),
        )) &&
      p.ordered_edge_ids.length > 0 &&
      p.ordered_edge_ids.length === p.ordered_node_ids.length - 1 &&
      p.ordered_edge_ids.every((id, i) =>
        edges.some(
          (e) =>
            e.id === id &&
            e.source === p.ordered_node_ids[i] &&
            e.target === p.ordered_node_ids[i + 1] &&
            e.sources.some((s) => p.evidence_ids_by_hop[i]?.includes(s.evidence_id)),
        ),
      ),
  )
  return { nodes, edges, paths: valid }
}

export function links(graph: GraphData, paths: KnowledgePath[], s?: Selection) {
  const path = s?.kind === 'path' ? paths.find((p) => p.id === s.id) : undefined
  const edges = graph.edges.filter((e) => {
    if (!s) return false
    if (s.kind === 'paper') return e.sources.some((x) => x.evidence_id === s.id)
    if (s.kind === 'node') return e.source === s.id || e.target === s.id
    if (s.kind === 'edge') return e.id === s.id
    return path?.ordered_edge_ids.includes(e.id)
  })
  const nodes = new Set(edges.flatMap((e) => [e.source, e.target]))
  if (s?.kind === 'node') nodes.add(s.id)
  const edgeIds = new Set(edges.map((e) => e.id))
  const evidence = new Set(
    s?.kind === 'paper'
      ? [s.id]
      : path?.path_type === 'multi_hop_native'
        ? path.full_path_evidence_ids
        : path
          ? path.evidence_ids_by_hop.flat()
          : edges.flatMap((e) => e.sources.map((x) => x.evidence_id)),
  )
  const related = paths.filter((p) =>
    s?.kind === 'node'
      ? p.ordered_node_ids.includes(s.id)
      : s?.kind === 'paper'
        ? p.evidence_ids_by_hop.some((ids) => ids.includes(s.id))
        : p.ordered_edge_ids.some((id) => edgeIds.has(id)),
  )
  return { path, nodes, edges, edgeIds, evidence, related }
}

// Link prose only through explicit path membership or the exact Evidence unit.
// A common paper, vocabulary match, or shared node never establishes an effect.
export function matches(r: Result, s?: Selection) {
  if (!s) return []
  const graph = supported(r.semantic_graph || { nodes: [], edges: [] }, r.knowledge_paths || [])
  const { evidence, related } = links(graph, graph.paths, s)
  const group = (r.brief || []).map((b, i) => {
    if (
      b.path_id &&
      graph.paths.some((p) => p.id === b.path_id) &&
      (s.kind === 'path' ? s.id === b.path_id : related.some((p) => p.id === b.path_id) && s.kind !== 'paper')
    )
      return { i, rank: 1 }
    if (b.citations.some((c) => evidence.has(c.evidence_id)) || b.path_sources?.some((id) => evidence.has(id)))
      return { i, rank: 2 }
    return { i, rank: 0 }
  })
  return group
    .filter((g) => g.rank)
    .sort((a, b) => a.rank - b.rank)
    .map((g) => g.i)
}

// Older saved answers only have numbered inline citations.
export function reference(r: Result, number: number, position: number) {
  const finding = r.findings?.[position]
  if (finding && r.paper_reference_numbers?.[finding.paper_id] === number) return finding.evidence_id
  return r.evidence_items?.find((c) => r.paper_reference_numbers?.[c.paper_id] === number)?.evidence_id
}
