import { useContext } from 'react'
import { Replay, passage, scanURL } from './archive'
import { useLanguage } from './i18n'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

type Range = { start: number; end: number }
export type Reading = Range & { kind: string; joins?: [number, number, string][] }
type ClauseView = {
  scan_agrees?: boolean
  text: string
  start?: number
  end?: number
  status: string
  section_path: string[]
  page?: number
  highlights: (Range & { text: string })[]
  reading_units: Reading[]
  table_refs: string[]
  item_missing?: boolean
}
export type SourceChunk = {
  reading_focus?: Range
  clause_view?: ClauseView
  prefer_facsimile?: boolean
  scan_locators?: { id: string; page: number }[]
  child_id?: string
  parent_id?: string
  reading_units?: Reading[]
  number_match?: boolean
  page_end?: number
  document_status?: string
  clause_text?: string
  clause?: string
  section?: string
  eligible?: boolean
  anchor?: string
  vector_chunk_id: string
  paper_id: string
  paper_title?: string
  paper_year?: string
  page_start?: number
  text?: string
  evidence_ids?: string[]
}
type View = {
  text: string
  reading_units: Reading[]
  focus: Range
  highlights: Range[]
  first: number
  last: number
}
export type ComparisonView = View & { comparison: 'omission' | 'locator' | 'difference' }
type Passage = {
  reading_match?: string
  reading_view?: View
  reading_units?: Reading[]
  match: 'exact' | 'layout' | 'adjacent_chunks' | 'partial' | 'missing'
  quote: string
  text?: string
  context_page_start?: number
  context_page_end?: number
  section?: string
  source_chunk_ids?: string[]
  highlights?: { start: number; end: number }[]
}
export type Context = {
  reading_view?: View
  reading_units?: Reading[]
  focus?: Range
  quote_parts?: Passage[]
  quote_location_status?: string
  paper_id: string
  paper_title?: string
  authors?: string
  year?: string
  doi?: string
  section?: string
  page_start?: number
  page_end?: number
  context_page_start?: number
  context_page_end?: number
  text: string
  highlights: { start: number; end: number }[]
  context_status: 'paragraph_context' | 'pdf_block_context' | 'fragment_context'
  context_source: 'source_pdf' | 'ordered_manifest_chunks'
  source_chunk_ids: string[]
}

export function highlighted(text: string, spans: Context['highlights']) {
  const parts: ReactNode[] = []
  let cursor = 0
  for (const span of spans) {
    if (span.start < cursor || span.start >= span.end || span.end > text.length) continue
    parts.push(text.slice(cursor, span.start))
    parts.push(<mark key={span.start}>{text.slice(span.start, span.end)}</mark>)
    cursor = span.end
  }
  parts.push(text.slice(cursor))
  return parts
}

// Keep offsets in UTF-16. Range boundaries always point into the original string.
export function PassageReader({
  text,
  spans = [],
  unit,
  units = [],
  focus,
}: {
  text: string
  spans?: Range[]
  unit?: string
  units?: Reading[]
  focus?: Range
}) {
  const { t, en } = useLanguage()
  const valid = spans
    .filter((x) => x.start >= 0 && x.end > x.start && x.end <= text.length)
    .sort((a, b) => a.start - b.start)
  const index = unit ? text.indexOf(unit) : -1
  const first = index >= 0 ? index : (focus?.start ?? valid[0]?.start ?? 0)
  const last = index >= 0 ? index + unit!.length : (focus?.end ?? valid.at(-1)?.end ?? first + 1)
  const rows = units.length ? units : [{ kind: 'paragraph', start: 0, end: text.length }]
  const [expanded, toggle] = useState(false)
  const active = rows.filter((r) => r.end > first && r.start < last)
  const start = active[0]?.start ?? 0,
    end = active.at(-1)?.end ?? text.length
  function render(a: number, b: number) {
    const block = (left: number, right: number) =>
      highlighted(
        text.slice(left, right),
        valid
          .filter((s) => s.end > left && s.start < right)
          .map((s) => ({ start: Math.max(0, s.start - left), end: Math.min(right, s.end) - left })),
      )

    return rows
      .filter((r) => r.start < b && r.end > a)
      .map((r) => {
        const content: ReactNode[] = []
        let pos = r.start
        for (const [left, right, space] of r.joins || []) {
          content.push(block(pos, left), space)
          pos = right
        }
        content.push(block(pos, r.end))
        return (
          <blockquote key={r.start} style={{ whiteSpace: r.kind === 'table' ? 'pre-wrap' : 'normal' }}>
            {r.kind === 'heading' ? <strong>{content}</strong> : content}
          </blockquote>
        )
      })
  }
  return (
    <>
      {(start > 0 || end < text.length) && (
        <button className="link" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          {expanded ? t('仅看相关段落') : t('展开前后文')}
        </button>
      )}
      {render(expanded ? 0 : start, expanded ? text.length : end)}
    </>
  )
}

function pages(t: (s: string) => string, first?: number, last?: number) {
  return first ? t('第 ') + first + (last && last !== first ? '–' + last : '') + t(' 页') : t('页码未知')
}

export function ComparisonReader({ view: v, quote }: { view: ComparisonView; quote: string }) {
  const { t, en } = useLanguage()
  const note = {
    omission: t('摘录省略了部分原文。'),
    locator: t('摘录另附表号。'),
    difference: t('原文与摘录有字符差异，请核对原版。'),
  }
  return (
    <>
      <p>
        {pages(t, v.first, v.last)} · {note[v.comparison]}
      </p>
      <PassageReader text={v.text} units={v.reading_units} focus={v.focus} spans={v.highlights} />
      <details>
        <summary>{t('对照研究摘录')}</summary>
        <blockquote style={{ whiteSpace: 'normal' }}>{quote}</blockquote>
      </details>
    </>
  )
}

export function ArticleReader({ context: c }: { context: Context }) {
  const { t, en } = useLanguage()
  const parts = c.quote_parts
  if (!parts?.length) {
    const v = c.reading_view || c
    return <PassageReader text={v.text} units={v.reading_units} focus={v.focus} spans={v.highlights} />
  }
  // The same paragraph may contain several independent quotes.
  const groups = new Map<string, View>()
  let incomplete = false
  for (const part of parts) {
    if (
      !part.reading_view &&
      (!part.text || (part.match === 'partial' && !part.reading_match) || part.match === 'missing')
    ) {
      incomplete = true
      continue
    }
    const v = part.reading_view
    const text = v?.text || part.text || ''
    const first = v?.first || part.context_page_start || 0,
      last = v?.last || part.context_page_end || first
    const highlights = v?.highlights || part.highlights || []
    const focus = v?.focus || { start: highlights[0]?.start ?? 0, end: highlights.at(-1)?.end ?? text.length }
    const key = JSON.stringify([first, last, text])
    const prior = groups.get(key)
    if (prior) {
      prior.focus = { start: Math.min(prior.focus.start, focus.start), end: Math.max(prior.focus.end, focus.end) }
      prior.highlights.push(
        ...highlights.filter((h) => !prior.highlights.some((x) => x.start === h.start && x.end === h.end)),
      )
    } else
      groups.set(key, {
        text,
        first,
        last,
        focus,
        reading_units: v?.reading_units || part.reading_units || [],
        highlights: [...highlights],
      })
  }
  return (
    <div className="quotePassages">
      {Array.from(groups.values()).map((v, i) => (
        <section key={i} className="quotePassage">
          <p>{pages(t, v.first, v.last)}</p>
          <PassageReader text={v.text} units={v.reading_units} focus={v.focus} spans={v.highlights} />
        </section>
      ))}
      {incomplete && (
        <details>
          <summary>{groups.size ? t('其余摘录未能完整定位') : t('未能定位完整引文')}</summary>
          {parts
            .filter((p) => !p.reading_view && !p.reading_match && ['missing', 'partial'].includes(p.match))
            .map((p, i) => (
              <section key={i}>
                <p>{t('研究摘录')}</p>
                <blockquote style={{ whiteSpace: 'normal' }}>{p.quote}</blockquote>
                {p.match === 'partial' && p.text && (
                  <details>
                    <summary>{t('对照相关段落')}</summary>
                    <PassageReader
                      text={p.text}
                      units={p.reading_units}
                      focus={{
                        start: p.highlights?.[0]?.start || 0,
                        end: p.highlights?.at(-1)?.end || p.text.length,
                      }}
                    />
                  </details>
                )}
              </section>
            ))}
        </details>
      )}
    </div>
  )
}

export function SourcePanel({
  chunk,
  query,
  evidenceId,
  initial,
}: {
  initial?: Context
  chunk: SourceChunk
  query: string
  evidenceId?: string
}) {
  const { t, en } = useLanguage()
  const preset = useContext(Replay)
  const [context, setContext] = useState<Context | null>(initial || null),
    [error, setError] = useState('')
  useEffect(() => {
    if (initial) {
      setContext(initial)
      setError('')
      return
    }
    let cancelled = false
    setContext(null)
    setError('')
    passage(preset, chunk)
      .then((data) => {
        if (!cancelled) setContext(data)
      })
      .catch(() => {
        if (!cancelled) setError('暂时无法读取原文。')
      })
    return () => {
      cancelled = true
    }
  }, [
    chunk.vector_chunk_id,
    chunk.child_id,
    chunk.parent_id,
    chunk.anchor,
    query,
    evidenceId,
    initial,
    preset,
    chunk.paper_id,
  ])
  const page =
    context?.reading_view?.first || context?.context_page_start || context?.page_start || chunk.page_start
  const end = context?.reading_view?.last || context?.context_page_end || context?.page_end || chunk.page_end
  const year = context?.year || chunk.paper_year
  let authors = context?.authors || t('作者未知')
  try {
    const list = JSON.parse(authors)
    if (Array.isArray(list)) authors = list.join('、')
  } catch {}
  return (
    <div className="panelbody">
      <h2>
        {context?.paper_title || chunk.paper_title || t(context || error ? '文献标题未知' : '正在定位文献…')}
      </h2>
      <p className="caption">
        {year || t('年份未知')}
        {!context?.quote_parts && ' · ' + pages(t, page, end)}
        {context?.section ? ' · ' + context.section : ''}
      </p>
      {error && <p className="contextNotice">{t(error)}</p>}
      {context?.context_status === 'fragment_context' && (
        <p className="caption">{t('仅定位到原文片段，完整边界待核。')}</p>
      )}
      {context ? <ArticleReader context={context} /> : !error && t('正在读取原文…')}

      {context && (
        <details className="bibliography">
          <summary>{t('作者与文献来源')}</summary>
          <p>{authors}</p>
          {context.doi && /^10\./.test(context.doi) && (
            <p>
              <a href={'https://doi.org/' + context.doi} target="_blank" rel="noreferrer">
                DOI · {context.doi} ↗
              </a>
            </p>
          )}
        </details>
      )}
    </div>
  )
}

function FocusedClause({ view }: { view: ClauseView }) {
  const { t, en } = useLanguage()
  const { text, reading_units: rows, highlights } = view
  // Never normalize source text before using server offsets.
  const marks = highlights.filter((h) => h.text && text.slice(h.start, h.end) === h.text)
  return (
    <section aria-label={t('条款定位')}>
      <PassageReader text={text} units={rows} spans={marks} focus={{ start: 0, end: text.length }} />
    </section>
  )
}

export function RegulationPanel({ chunk }: { chunk: SourceChunk }) {
  const { t, en } = useLanguage()
  const text = chunk.text || ''
  const scan = chunk.scan_locators?.length === 1 && chunk.scan_locators[0]
  const view = chunk.clause_view
  const valid =
    view &&
    view.text &&
    typeof view.start === 'number' &&
    Array.from(text).slice(view.start, view.end).join('') === view.text
  const image = scan && /^[a-f0-9]{64}$/.test(scan.id) && (chunk.prefer_facsimile || !valid)
  const pos = chunk.anchor ? text.indexOf(chunk.anchor) : -1
  const exact = chunk.anchor && pos >= 0 && text.lastIndexOf(chunk.anchor) === pos
  const first = view?.page || (scan && scan.page) || chunk.page_start
  const last = view?.page || (scan && scan.page) || chunk.page_end
  const path = view?.section_path.length
    ? view.section_path.join(' › ')
    : chunk.clause
      ? t('条号 ') + chunk.clause
      : ''
  const offset = valid ? Array.from(text).slice(0, view.start).join('').length : -1
  const agreed = view?.scan_agrees ? view.highlights.filter((h) => view.text.slice(h.start, h.end) === h.text) : []
  const showText = valid && (!image || agreed.length > 0)
  return (
    <div className="panelbody" key={chunk.vector_chunk_id + pos}>
      <div className="paneleyebrow">
        {chunk.document_status ? t(chunk.document_status) : t('版本与适用范围待核')}
      </div>
      <h2>{chunk.paper_title || t('规范名称未知')}</h2>
      <p className="caption">{[path, pages(t, first, last)].filter(Boolean).join(' · ')}</p>
      {view?.item_missing && <p>{t('未能唯一定位款项，请核对整条原文。')}</p>}
      {showText &&
        view &&
        (!image ? (
          <FocusedClause view={view} />
        ) : (
          agreed.map((h) => (
            <blockquote key={h.start}>
              <mark>{h.text}</mark>
            </blockquote>
          ))
        ))}
      {image && scan && (
        <img
          src={scanURL(scan.id, true)}
          alt={t('第 ') + scan.page + t(' 页条文原图')}
          style={{ width: '100%' }}
        />
      )}
      {image ? (
        <p className="caption">{t('识别结果存在差异，请以原页为准。')}</p>
      ) : (
        view?.status === 'fragment' && <p className="caption">{t('仅定位到原文片段，完整边界待核。')}</p>
      )}
      {!showText &&
        !image &&
        (exact && chunk.anchor!.length <= 240 ? (
          <blockquote>{chunk.anchor}</blockquote>
        ) : (
          <p>{t('未能唯一定位条款，请核对原件。')}</p>
        ))}
      {chunk.scan_locators
        ?.filter((loc) => /^[a-f0-9]{64}$/.test(loc.id))
        .map((loc) => (
          <a className="link" key={loc.id} href={scanURL(loc.id)} target="_blank" rel="noreferrer">
            {t('核对扫描原页 · PDF 第')} {loc.page} {t('页')}
          </a>
        ))}
      {text && (
        <details className="bibliography">
          <summary>{t('查看识别文本与前后文')}</summary>
          <PassageReader
            text={text}
            units={chunk.reading_units}
            spans={
              valid && view && offset >= 0
                ? view.highlights
                    .map((h) => ({ start: offset + h.start, end: offset + h.end }))
                    .filter((s, i) => text.slice(s.start, s.end) === view.highlights[i].text)
                : []
            }
            focus={chunk.reading_focus || { start: 0, end: text.length }}
          />
        </details>
      )}
    </div>
  )
}
