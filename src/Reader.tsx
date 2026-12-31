import { useState } from 'react'
import { useLanguage } from './i18n'
import type { Source } from './engine'
export function Reader({ row }: { row?: Source }) {
  return <Passage key={row?.vector_chunk_id + '-' + row?.anchor} original={row} />
}
function Passage({ original }: { original?: Source }) {
  const [row, set] = useState(original)
  const [status, report] = useState('')
  const [busy, loading] = useState(false)
  async function step(direction: string) {
    if (!row || busy) return
    loading(true)
    report('')
    try {
      const res = await fetch('/api/adjacent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Evia': '1' },
        body: JSON.stringify({ chunk: row.vector_chunk_id, direction }),
      })
      if (!res.ok) throw Error()
      const data = await res.json()
      if (data.row) set(data.row)
      else report(t('已到本篇边界', 'No further passage in this document.'))
    } catch {
      report(t('无法读取', 'Passage unavailable.'))
    } finally {
      loading(false)
    }
  }
  const { en, t } = useLanguage()
  if (!row) return <p>{t('来源不可用', 'Source unavailable')}</p>
  const anchor = row.anchor || ''
  const i = anchor ? row.text.indexOf(anchor) : -1
  return (
    <section className="record">
      <small>
        {row.kind === 'note'
          ? t('公开研究笔记 · 非论文原文', 'Public reading note · paraphrase')
          : row.kind === 'reviewed'
            ? t('人工审核的导入记录', 'Reviewed import')
            : t('导入原文 · 未经图谱审核', 'Source text · unreviewed')}
      </small>
      <h2>{row.paper_title}</h2>
      <p className="bibliography">
        {row.authors || t('作者未知', 'Unknown authors')} · {row.paper_year || t('年份未知')} ·{' '}
        {row.section || t('章节未知', 'Section unknown')}
      </p>
      {!en && row.zh && <p>{row.zh}</p>}
      <blockquote style={{ whiteSpace: 'pre-wrap' }}>
        {i < 0 ? (
          row.text
        ) : (
          <>
            {row.text.slice(0, i)}
            <mark>{anchor}</mark>
            {row.text.slice(i + anchor.length)}
          </>
        )}
      </blockquote>
      {row.url && /^https:\/\/(?:pubmed|pmc)\.ncbi\.nlm\.nih\.gov\//.test(row.url) && (
        <a target="_blank" rel="noreferrer" href={row.url}>
          {t('查阅公开研究记录', 'Read the published record')} ↗
        </a>
      )}
      <p className="caption">
        {t('页码', 'Page')} {row.page_start ?? t('未知', 'unknown')} ·{' '}
        {row.offset === undefined && !row.paragraph_id
          ? t('上下文不完整', 'Incomplete context')
          : t('仅展示定位片段', 'Located excerpt only')}
      </p>
      {row.kind !== 'note' && (
        <>
          <div className="anchorTabs">
            <button disabled={busy} onClick={() => step('previous')}>
              ← {t('上一段', 'Previous')}
            </button>
            <button
              disabled={busy}
              onClick={() => {
                set(original)
                report('')
              }}
            >
              {t('返回引用', 'Cited passage')}
            </button>
            <button disabled={busy} onClick={() => step('next')}>
              {t('下一段', 'Next')} →
            </button>
          </div>
          <small role="status">
            {status ||
              t(
                '按导入顺序阅读，收藏与引用保留初始位置。',
                'Import order. Bookmarks stay on the initial passage.',
              )}
          </small>
        </>
      )}
      <details>
        <summary>{t('来源标识与元数据', 'Source identifiers and metadata')}</summary>
        <pre style={{ whiteSpace: 'pre-wrap' }}>
          {JSON.stringify(
            {
              paper_id: row.paper_id,
              vector_chunk_id: row.vector_chunk_id,
              paragraph_id: row.paragraph_id,
              offset: row.offset,
              evidence_id: row.evidence_id,
              metadata: row.metadata,
            },
            null,
            2,
          )}
        </pre>
      </details>
    </section>
  )
}
