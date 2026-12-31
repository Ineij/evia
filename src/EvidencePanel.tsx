import { useContext } from 'react'
import { Replay, evidence } from './archive'
import { label } from './GraphCanvas'
import { useLanguage } from './i18n'
import { StudyConditions, type StudySpan } from './StudyConditions'
import { EvidenceProvenance, type Provenance } from './EvidenceProvenance'
import { useEffect, useState } from 'react'
import { SourcePanel, ComparisonReader, type ComparisonView, type Context } from './SourcePanel'
type NativePath = {
  hop_count: number
  nodes: { type: string; name: string }[]
  paper_title: string
  graph_persisted: boolean
}
export function EvidencePanel({ id, excerpt, note }: { id: string; excerpt?: string; note?: string }) {
  const { t, en } = useLanguage()
  const preset = useContext(Replay)
  const [detail, setDetail] = useState<{
      source_profile?: { spans: StudySpan[] }
      comparison_view?: ComparisonView
      record_source?: string
      provenance?: Provenance
      excerpt?: string
      evidence: Record<string, unknown>
      papers: Record<string, unknown>[]
    } | null>(null),
    [source, setSource] = useState<(Context & { chunk_id: string }) | null>(null),
    [native, setNative] = useState<NativePath[]>([]),
    [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    setDetail(null)
    setSource(null)
    setNative([])
    setError('')
    evidence(preset, id)
      .then(({ detail: d, native }) => {
        if (cancelled) return
        setDetail(d)
        setSource(d.context || null)
        setNative(native.paths.filter((p) => p.hop_count > 1))
        if (!d.context && !d.comparison_view && !d.provenance?.summary.pdf_located) setError('未能定位论文原文。')
      })
      .catch(() => {
        if (!cancelled) setError('证据服务暂不可用')
      })
    return () => {
      cancelled = true
    }
  }, [id, excerpt, preset])
  const paths = native.length > 0 && (
    <details className="panelbody">
      <summary>
        {t('研究中的关联 ·')} {native.length}
      </summary>
      {native.map((path, index) => (
        <p key={index}>
          {path.nodes.map((node, i) => (
            <span key={i}>
              {i > 0 && <span title={path.paper_title}> → </span>}
              {label(node, en)}
            </span>
          ))}
        </p>
      ))}
    </details>
  )
  const origins = (
    <>
      {detail?.record_source === 'snapshot' && (
        <p className="contextNotice">{t('在线记录暂不可用，下方为本地导出版本。')}</p>
      )}
      {detail?.provenance && (!source || source.quote_location_status === 'partial_match') && (
        <EvidenceProvenance data={detail.provenance} />
      )}
    </>
  )
  const study = detail?.papers?.[0]
  const conditions = detail && (
    <StudyConditions
      context={detail.evidence?.Clinical_Context}
      population={detail.evidence?.Population}
      design={study?.Study_Design}
      note={note}
      spans={detail.source_profile?.spans}
    />
  )
  if (detail?.comparison_view && excerpt) {
    const doi = String(study?.DOI || source?.doi || '')
    return (
      <>
        {conditions}
        <div className="panelbody">
          <h2>{String(study?.Title || source?.paper_title || t('研究原文'))}</h2>
          <ComparisonReader view={detail.comparison_view} quote={excerpt} />

          {/^10\./.test(doi) && (
            <a href={'https://doi.org/' + doi} target="_blank" rel="noreferrer">
              {t('打开文献来源 ↗')}
            </a>
          )}
        </div>
        {origins}
        {paths}
      </>
    )
  }
  if (source)
    return (
      <>
        {conditions}
        <SourcePanel
          initial={source}
          evidenceId={id}
          chunk={{ vector_chunk_id: source.chunk_id, paper_id: source.paper_id, paper_title: source.paper_title }}
          query={String(detail?.excerpt || detail?.evidence?.Quote || '')}
        />
        {origins}
        {paths}
      </>
    )
  if (!detail)
    return (
      <p className="contextNotice" role="status">
        {t(error || '正在读取文献…')}
      </p>
    )
  const paper = detail?.papers?.[0]
  return (
    <div className="panelbody">
      {conditions}
      {origins}
      <div className="paneleyebrow">{t('研究摘录')}</div>
      <h2>{String(paper?.Title || t('文献标题未知'))}</h2>
      <p>
        {String(paper?.Authors || t('作者未知'))} · {String(paper?.Year || t('年份未知'))}
      </p>

      {error && <p className="contextNotice">{t(error)}</p>}
      {typeof paper?.DOI === 'string' && /^10\./.test(paper.DOI) && (
        <a href={'https://doi.org/' + paper.DOI} target="_blank" rel="noreferrer">
          {t('打开文献来源 ↗')}
        </a>
      )}
      {detail?.excerpt && !detail.provenance?.summary.pdf_located && (
        <details>
          <summary>{t('研究摘录')}</summary>
          <blockquote>{detail.excerpt}</blockquote>
        </details>
      )}
      {paths}
    </div>
  )
}
