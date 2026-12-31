type Anchor = { vector_chunk_id: string; paper_id: string; page_start?: number; page_end?: number; quote: string }
type Comparison = {
  evidence_id: string
  paper_id: string
  relation_id: string
  exposure: string
  endpoint: string
  direction: string
  relation_type: string
  measurement?: string
  control?: string
  clinical_context?: string
  population?: string
  context_fit: string
  conflicts: string[]
  study_design?: string
  study_design_level?: string
}
export type Criterion = {
  synthesis?: { measurement_count: number; context_count: number; inconclusive_ids: string[] }
  id: string
  description: string
  evidence_ids: string[]
  status?: string
  comparisons?: Comparison[]
  signals?: string[]
  paper_count?: number
}
export type Strategy = {
  id: string
  title: string
  design_objective: string
  design_target: string
  design_intervention: string
  study_design?: string
  expected_effect: string
  applicable_context: string
  supporting_evidence: string[]
  support_scope: string
  limitations: string
  verification_status: string
  criterion_ids: string[]
  paper_ids: string[]
  source_chunk_ids: string[]
  regulation_review?: {
    title: string
    status: string
    vector_chunk_id: string
    page_start?: number
    topics: string[]
  }[]
  mechanism?: string
  mechanism_paths?: { status: string; path_id: string; ordered_node_ids: string[] }[]
  intervention_source?: Anchor
  result_source?: Anchor
  verification_plan?: string
  measurement?: string
  comparator?: string
  applicability?: { context_fit: string; matched: string[]; unknown: string[] }
}
