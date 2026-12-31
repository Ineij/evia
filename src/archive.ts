import { createContext } from 'react'
import type { Result } from './Review'
import type { Context } from './SourcePanel'
import type { Provenance } from './EvidenceProvenance'
import type { StudySpan } from './StudyConditions'
import type { ComparisonView } from './SourcePanel'

export const Replay = createContext('')
export type Preset = {
  id: string
  query: string
  kind: string
  paths: number
  sources: number
  rules: number
  sha256: string
}
type Index = { cases: Preset[]; shards: Record<string, string> }
type Resource = { result: Result; passages: Record<string, Context>; evidence: Record<string, string> }
export type EvidenceRecord = {
  detail: {
    source_profile?: { spans: StudySpan[] }
    comparison_view?: ComparisonView
    record_source?: string
    provenance?: Provenance
    excerpt?: string
    evidence: Record<string, unknown>
    papers: Record<string, unknown>[]
    context?: Context & { chunk_id: string }
  }
  native: {
    paths: {
      hop_count: number
      nodes: { type: string; name: string }[]
      paper_title: string
      graph_persisted: boolean
    }[]
  }
  extra: Record<string, { text: string; reading_units: import('./SourcePanel').Reading[] }>
}
const root = import.meta.env.BASE_URL + 'showcase/'
const cached = new Map<string, Promise<unknown>>()
function resource<T>(name: string): Promise<T> {
  if (!cached.has(name)) {
    const task = fetch(root + name)
      .then((response) => {
        if (!response.ok) throw Error('Archive unavailable')
        return response.json()
      })
      .catch((err) => {
        cached.delete(name)
        throw err
      })
    cached.set(name, task)
  }
  return cached.get(name) as Promise<T>
}
export const catalog = () => resource<Index>('index.json')
async function capture(id: string) {
  if (!/^[a-z]+$/.test(id)) throw Error()
  return resource<Resource>('cases/' + id + '.json')
}
export async function replay(id: string): Promise<Result> {
  const { result } = await capture(id)
  return { ...result, mode: 'replay', preset: id }
}
export async function evidence(id: string, eid: string) {
  const [index, item] = await Promise.all([catalog(), capture(id)])
  const key = item.evidence[eid]
  if (!key || !index.shards[key]) throw Error('Unknown source')
  const bundle = await resource<Record<string, EvidenceRecord>>(index.shards[key])
  const data = bundle[key]
  if (data?.detail.evidence.id !== eid) throw Error('Source mismatch')
  return data
}
export async function passage(id: string, chunk: import('./SourcePanel').SourceChunk) {
  const key = chunk.anchor ? chunk.vector_chunk_id : chunk.child_id || chunk.parent_id || chunk.vector_chunk_id
  const data = (await capture(id)).passages[key + '\n' + (chunk.anchor || '')]
  if (!data || data.paper_id !== chunk.paper_id) throw Error('Passage mismatch')
  return data
}
export function scanURL(id: string, crop = false) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw Error()
  return root + 'scans/' + id + (crop ? '-crop' : '') + '.png'
}
