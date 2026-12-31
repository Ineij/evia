export type EvidenceItem = {
  source_location?: { page?: number; section?: string } | null
  child_id?: string
  parent_id?: string
  id: string
  evidence_id?: string
  paper_id: string
  chunk_id?: string
  title?: string
  authors?: string
  year?: string
  original_text: string
  population?: string
  research_context?: string
  study_design?: string
  retrieval_sources: string[]
  relevance_score: number
  reranker_score?: number
  concepts: { id: string; name: string }[]
}
