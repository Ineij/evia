import { test } from 'node:test'
import assert from 'node:assert/strict'
import { supported, links, matches } from './src/linking.ts'
const nodes = ['Design_Element', 'Process', 'Outcome'].map((label, id) => ({ id: String(id), label }))
const edges = ['a', 'b'].map((id, i) => ({
  id,
  source: String(i),
  target: String(i + 1),
  sources: [{ paper_id: 'same', evidence_id: id }],
}))
const graph = { nodes, edges }
const path = {
  id: 'ab',
  ordered_node_ids: ['0', '1', '2'],
  ordered_edge_ids: ['a', 'b'],
  evidence_ids_by_hop: [['a'], ['b']],
}
test('only directed hops with local support survive', () => {
  const result = supported(
    { ...graph, edges: [...edges, { ...edges[0], id: 'shortcut', target: '2', sources: [] }] },
    [path, { ...path, ordered_node_ids: ['0', '2'] }, { ...path, evidence_ids_by_hop: [['b'], ['a']] }],
  )
  assert.deepEqual(result.paths, [path])
  assert.deepEqual(result.edges, edges)
  assert.deepEqual([...links(graph, [path], { kind: 'path', id: 'ab' }).nodes], ['0', '1', '2'])
})
test('same paper never substitutes for an Evidence id', () => {
  const r = { semantic_graph: graph, brief: edges.map((e) => ({ citations: e.sources })) }
  assert.deepEqual(matches(r, { kind: 'edge', id: 'b' }), [1])
  assert.deepEqual(matches(r, { kind: 'node', id: '0' }), [0])
  assert.deepEqual(matches(r, { kind: 'paper', id: 'same' }), [])
})
test('a reconstructed same-unit path requires support from that unit on every hop', () => {
  const native = { ...path, path_type: 'multi_hop_native', full_path_evidence_ids: ['a'] }
  assert.equal(supported(graph, [native]).paths.length, 0)
  const both = {
    ...graph,
    edges: edges.map((e) => ({ ...e, sources: [...e.sources, { evidence_id: 'common' }] })),
  }
  const verified = {
    ...native,
    full_path_evidence_ids: ['common'],
    evidence_ids_by_hop: [
      ['a', 'common'],
      ['b', 'common'],
    ],
  }
  assert.equal(supported(both, [verified]).paths.length, 1)
  assert.deepEqual([...links(both, [verified], { kind: 'path', id: 'ab' }).evidence], ['common'])
})
