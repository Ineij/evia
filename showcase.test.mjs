import { strict as assert } from 'node:assert'
import test from 'node:test'
import { readdirSync, lstatSync } from 'node:fs'
import { supported } from './src/linking.ts'
import { archive } from './scripts/archive.mjs'

const { cases, index, sources, files } = archive()
test('Only approved, reachable assets and distinct questions ship', () => {
  assert.deepEqual(
    files,
    new Set(readdirSync('showcase', { recursive: true }).filter((p) => !lstatSync('showcase/' + p).isDirectory())),
  )
  assert.equal(new Set(index.cases.map((c) => c.query)).size, 15)
  assert.equal(index.cases.filter((c) => c.kind === 'design_strategy').length, 11)
  assert.equal(new Set(index.cases.map((c) => c.kind)).size, 5)
  assert.equal(sources.size, Object.keys(index.shards).length)
})
for (const item of index.cases) {
  test('Full replay and provenance • ' + item.id, () => {
    const { result: r, passages, evidence } = cases.get(item.id)
    assert.ok(r.final_response.trim())
    assert.equal(item.sources, 20)
    assert.equal(r.evidence_items.length, item.sources)
    assert.equal(r.regulations.length, item.rules)
    const g = supported(r.semantic_graph, r.knowledge_paths)
    assert.equal(g.edges.length, r.semantic_graph.edges.length)
    assert.equal(g.paths.length, item.paths)
    assert.equal(g.paths.length, r.knowledge_paths.length)
    for (const p of g.paths) {
      assert.equal(p.hop_count, p.ordered_edge_ids.length)
      for (const ids of p.evidence_ids_by_hop) for (const id of ids) assert.ok(evidence[id])
      if (p.path_type === 'multi_hop_synthesized') assert.equal(p.full_path_evidence_ids.length, 0)
    }
    for (const [id, key] of Object.entries(evidence)) assert.equal(sources.get(key).detail.evidence.id, id)
    for (const edge of g.edges) for (const s of edge.sources) assert.ok(evidence[s.evidence_id])
    for (const c of r.evidence_items) {
      if (c.evidence_id) assert.ok(evidence[c.evidence_id])
      else {
        const chunk = r.chunks.find(
          (v) =>
            v.vector_chunk_id === c.chunk_id &&
            v.paper_id === c.paper_id &&
            (!c.child_id || c.child_id === v.child_id),
        )
        const key = chunk
          ? chunk.child_id || chunk.parent_id || chunk.vector_chunk_id
          : c.child_id || c.parent_id || c.chunk_id
        assert.equal(passages[key + '\n'].paper_id, c.paper_id)
      }
    }
    function anchor(a) {
      const p = passages[a.vector_chunk_id + '\n' + a.quote]
      assert.equal(p.paper_id, a.paper_id)
      assert.ok(
        [p, p.reading_view].some((v) => v?.highlights?.some((h) => v.text.slice(h.start, h.end) === a.quote)),
      )
    }
    for (const b of r.brief) {
      if (b.method_source) anchor(b.method_source)
      for (const c of [...b.citations, ...(b.inline_citations || [])]) {
        assert.equal(r.paper_reference_numbers[c.paper_id], c.number)
        assert.ok(evidence[c.evidence_id])
      }
      for (const n of b.rules || []) assert.ok(r.regulations[n - 1])
    }
    for (const st of r.strategies) {
      assert.ok(st.criterion_ids.length)
      for (const id of st.criterion_ids) assert.ok(r.criteria.some((c) => c.id === id))
      for (const id of st.supporting_evidence) assert.ok(evidence[id])
      anchor(st.intervention_source)
      anchor(st.result_source)
    }
  })
}
