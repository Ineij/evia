import assert from 'node:assert/strict'
import test from 'node:test'
import { layout, focusedLayout, focusedRoute } from './src/graphLayout.ts'

// Minimal geometry fixtures. Empty sources must never contribute a route.
const nodes = ['d1', 'd2', 'p1', 'p2', 'p3', 'o1', 'o2'].map((id) => ({
  id,
  label: { d: 'Design_Element', p: 'Process', o: 'Outcome' }[id[0]],
}))
const edges = ['d1-d2', 'd2-p1', 'p1-p2', 'p2-p3', 'p3-o1', 'o1-o2', 'd1-o1', 'd2-o1', 'd1-o2'].map((id) => {
  const [source, target] = id.split('-')
  return { id, source, target, sources: [{}] }
})
const graph = { nodes, edges: [...edges, { id: 'hidden', source: 'd2', target: 'o2', sources: [] }] }
const name = (n) => (n.id === 'p2' ? 'Accessibility and Barrier-Free Design' : n.id)
const onFace = (point, node) =>
  Math.abs(point.x - node.x) <= node.w / 2 + 0.001 &&
  Math.abs(point.y - node.y) <= node.h / 2 + 0.001 &&
  (Math.abs(Math.abs(point.x - node.x) - node.w / 2) < 0.001 ||
    Math.abs(Math.abs(point.y - node.y) - node.h / 2) < 0.001)
function check(route, positions, source, target) {
  let start = route.start
  assert.ok(onFace(start, positions.get(source)))
  for (const [a, b, end] of route.curves) {
    for (let i = 1; i < 100; i++) {
      const t = i / 100,
        s = 1 - t
      const at = (k) => start[k] * s ** 3 + 3 * a[k] * t * s * s + 3 * b[k] * t * t * s + end[k] * t ** 3
      const x = at('x'),
        y = at('y')
      for (const box of positions.values()) {
        assert.ok(Math.abs(x - box.x) >= box.w / 2 - 0.001 || Math.abs(y - box.y) >= box.h / 2 - 0.001)
      }
    }
    start = end
  }
  assert.ok(onFace(start, positions.get(target)))
}

for (const w of [260, 390, 480, 850, 1320]) {
  test('Complete graph preserves supported edges and clears nodes at ' + w, () => {
    const { positions, routes } = layout(graph, w, w > 1000, name)
    assert.equal(positions.size, nodes.length)
    assert.deepEqual(
      [...routes.keys()],
      edges.map((e) => e.id),
    )
    for (const e of edges) check(routes.get(e.id), positions, e.source, e.target)
    const ports = edges.filter((e) => e.target === 'o1').map((e) => routes.get(e.id).curves.at(-1)[2].y)
    assert.equal(new Set(ports).size, ports.length)
  })
  test('Focus wraps the whole ordered path at ' + w, () => {
    const { positions } = focusedLayout(nodes, w, w > 1000, name)
    assert.deepEqual(
      [...positions.keys()],
      nodes.map((n) => n.id),
    )
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1].id,
        b = nodes[i].id
      check(focusedRoute(positions.get(a), positions.get(b)), positions, a, b)
    }
  })
}

test('Compact graph reserves touch height without losing or crossing supported nodes', () => {
  for (const width of [330, 366, 720]) {
    const { positions, routes } = layout(graph, width, false, name, 280, true)
    assert.equal(positions.size, nodes.length)
    assert.deepEqual(
      [...routes.keys()],
      edges.map((e) => e.id),
    )
    for (const { h } of positions.values()) assert.ok(h >= 34)
    for (const e of edges) check(routes.get(e.id), positions, e.source, e.target)
  }
})
