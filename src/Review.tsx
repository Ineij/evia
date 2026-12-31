import { StudyConditions } from './StudyConditions'
import { EvidencePanel } from './EvidencePanel'
import { SourcePanel, RegulationPanel } from './SourcePanel'
import { scanURL } from './archive'
import { reference, supported } from './linking'
import { useLanguage } from './i18n'
import { Reader } from './Reader'
import { studyTags } from './studyTags'
import { Fragment, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Bookmark, ChevronRight, FileText, Search, X } from 'lucide-react'
import type { Chunk } from './WorkspaceViews'
import type { EvidenceItem } from './EvidenceItems'
import { type Strategy, type Criterion } from './strategies'
import { label, pathName, relation, type GraphData, type GraphEdge, type KnowledgePath } from './GraphCanvas'
import { CitedAnswer } from './CitedAnswer'
export type Citation = { evidence_id: string; paper_id: string; number: number }
type DocumentRef = { url: string; label: string; detail: string; number: number }
const safeRef = (ref: DocumentRef) =>
  /^https:\/\/(?:www\.healthdesign\.org|www\.nationalacademies\.org|healthcaredesignmagazine\.com|europepmc\.org|www\.england\.nhs\.uk|www\.nhc\.gov\.cn|wjw\.fj\.gov\.cn)\//.test(
    ref.url,
  )
export function documents(r?: Result | null) {
  const refs = new Map<number, DocumentRef>()
  r?.brief?.forEach((b) => b.document_refs?.filter(safeRef).forEach((d) => refs.set(d.number, d)))
  return Array.from(refs.values())
}
type Block = {
  originalText?: string
  document_refs?: DocumentRef[]
  method_source?: { vector_chunk_id: string; paper_id: string; quote: string }
  source_label?: string
  scan_id?: string
  source_url?: string
  rules?: number[]
  title: string
  text: string
  inline_citations?: Citation[]
  citations: Citation[]
  role?: string
  strategy_ids?: string[]
  path_sources?: string[]
  path_id?: string
}
export type Result = {
  answer_paragraphs?: { key: string; parts: number[] }[]
  applicability_notes?: Record<string, string>
  external_records?: {
    pmid?: string
    external_id?: string
    provider?: string
    title: string
    url: string
    year?: string
  }[]
  graph_diagnostics?: { status: string; reads: { attempt: number; duration_ms: number; status: string }[] }
  composition?: { status: string; depth: string }
  query: string
  brief?: Block[]
  source_evidence_id?: string
  preset?: string
  mode?: string
  flags?: string[]
  answer?: string | null
  evidence_items?: EvidenceItem[]
  semantic_graph?: GraphData
  knowledge_paths?: KnowledgePath[]
  paper_reference_numbers?: Record<string, number>
  events?: { phase: string; detail: string; duration_ms?: number }[]
  mapped_concepts?: GraphData['nodes']
  result_kind: string
  final_response: string
  chunks: Chunk[]
  regulations: Chunk[]
  criteria: Criterion[]
  translation_trace?: { withheld?: Record<string, number> }
  parsed_task?: { project_context?: Record<string, string> }
  strategies: Strategy[]
  findings?: { evidence_id: string; paper_id: string; exact_quote?: string }[]
  uncertainties?: string[]
  run_id: string
  session_id: string
}
export type Sheet =
  | { kind: 'sources' | 'regulations' }
  | { kind: 'paper'; id: string }
  | { kind: 'passage'; chunk: Chunk; eid?: string; strategy?: Strategy }
  | { kind: 'code'; chunk: Chunk }
  | { kind: 'path'; path: KnowledgePath }
  | { kind: 'edge'; edge: GraphEdge }
  | { kind: 'node'; node: GraphData['nodes'][number] }
export const openCard = (item: EvidenceItem, chunks: Chunk[] = []): Sheet =>
  item.evidence_id
    ? { kind: 'paper', id: item.evidence_id }
    : {
        kind: 'passage',
        chunk: chunks.find(
          (c) =>
            c.vector_chunk_id === item.chunk_id &&
            c.paper_id === item.paper_id &&
            (!item.child_id || c.child_id === item.child_id),
        ) ?? {
          page_start: item.source_location?.page,
          section: item.source_location?.section,
          paper_year: item.year,
          child_id: item.child_id,
          parent_id: item.parent_id || undefined,
          paper_id: item.paper_id,
          paper_title: item.title || '',
          vector_chunk_id: item.chunk_id || '',
          kind: 'paper',
          text: item.original_text,
        },
      }
type Open = (sheet: Sheet) => void
export function SourceList({
  r,
  open,
  compact = false,
  evidence,
}: {
  evidence?: Set<string>
  r: Result
  open: Open
  compact?: boolean
}) {
  const { t, en } = useLanguage()
  const [filter, setFilter] = useState(''),
    [more, expand] = useState(false)
  const cited = new Set(r.brief?.flatMap((b) => b.citations.map((c) => (r.preset ? c.evidence_id : c.paper_id))))
  const [all, includeAll] = useState(false)
  const docs = compact
    ? []
    : documents(r).filter((d) => [d.label, d.detail, d.url].join(' ').toLowerCase().includes(filter.toLowerCase()))
  const matches = (r.evidence_items || [])
    .map((card, i) => ({ card, i }))
    .filter(
      ({ card }) => compact || all || !cited.size || cited.has(r.preset ? card.evidence_id || '' : card.paper_id),
    )
    .filter(({ card }) =>
      [card.title, card.authors, card.original_text].join(' ').toLowerCase().includes(filter.toLowerCase()),
    )
  const items = compact
    ? matches
    : matches.filter(({ card }, index) => matches.findIndex((x) => x.card.paper_id === card.paper_id) === index)
  const count = Math.max(4, items.findIndex((x) => evidence?.has(x.card.evidence_id || '')) + 1)
  return (
    <div className="sources">
      {!compact && cited.size > 0 && (
        <div className="anchorTabs">
          <button aria-pressed={!all} className={!all ? 'selected' : ''} onClick={() => includeAll(false)}>
            {t('正文引用')}
          </button>
          <button aria-pressed={all} className={all ? 'selected' : ''} onClick={() => includeAll(true)}>
            {t('全部来源')}
          </button>
        </div>
      )}
      {!compact && (
        <label className="searchLine">
          <Search size={15} />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t('在本次来源中查找')} />
        </label>
      )}
      {items.slice(0, compact && !more ? count : undefined).map(({ card, i }) => (
        <button
          key={card.id}
          data-match={evidence?.has(card.evidence_id || '')}
          className="sourceRow"
          onClick={() => open(openCard(card, r.chunks))}
        >
          <span className="refNo">{r.paper_reference_numbers?.[card.paper_id] || i + 1}</span>
          <span>
            <small>
              {card.year || t('年份未知')} ·{' '}
              {r.preset && card.evidence_id
                ? studyTags(card.research_context, card.population, card.study_design)[2]
                    .tags.map((x) => t(x))
                    .join(' · ')
                : card.retrieval_sources.includes('note')
                  ? t('公开研究笔记', 'Public reading note')
                  : card.evidence_id
                    ? t('已审核导入', 'Reviewed import')
                    : t('补充原文')}
            </small>
            <strong>{card.title || t('文献标题未知')}</strong>
            {compact && <span className="cut">{card.original_text || t('原始摘录缺失')}</span>}
          </span>
          <ChevronRight size={15} />
        </button>
      ))}
      {docs.map((d) => (
        <a className="sourceRow" key={d.url} target="_blank" rel="noreferrer" href={d.url}>
          <span className="refNo">
            {t('参')}
            {d.number}
          </span>
          <span>
            <small>{d.detail}</small>
            <strong>{d.label}</strong>
          </span>
          <ArrowUpRight size={15} />
        </a>
      ))}
      {!items.length && !docs.length && <p className="caption">{t('没有符合条件的来源。')}</p>}
      {compact && items.length > count && (
        <button className="link" onClick={() => expand(!more)}>
          {more ? t('收起列表') : t('展开其余 ') + (items.length - count) + t(' 条')}
        </button>
      )}
    </div>
  )
}
function passage(s: Strategy, result: boolean): Sheet {
  const a = (result ? s.result_source : s.intervention_source)!
  return {
    kind: 'passage',
    strategy: s,
    eid: s.supporting_evidence[0],
    chunk: {
      page_start: a.page_start,
      page_end: a.page_end,
      vector_chunk_id: a.vector_chunk_id,
      paper_id: a.paper_id,
      paper_title: '',
      kind: 'reviewed',
      text: a.quote,
      anchor: a.quote,
    },
  }
}
export function Answer({
  r,
  open,
  evidence,
  selected,
  showPath,
  save,
  canSave,
  activePath,
}: {
  selected: number[]
  evidence: Set<string>
  activePath?: string
  r: Result
  open: Open
  showPath: (id: string) => void
  save: (kind: string, id: string) => void
  canSave: boolean
}) {
  const { en, t } = useLanguage()
  const cards = r.evidence_items || []
  const paths = supported(r.semantic_graph || { nodes: [], edges: [] }, r.knowledge_paths || []).paths
  const prose = (b: Block) => {
    if (!b.path_id || !paths.some((p) => p.id === b.path_id)) return b.text
    return (
      <span
        className="claim"
        role="button"
        tabIndex={0}
        aria-pressed={b.path_id === activePath}
        title={t('在图中查看这条路径')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            showPath(b.path_id!)
          }
        }}
        onClick={() => {
          if (!window.getSelection()?.toString()) showPath(b.path_id!)
        }}
      >
        {b.text}
      </span>
    )
  }
  const ref = (c: Citation, b: Block) => {
    const anchor = b.method_source
    if (r.preset && anchor?.paper_id === c.paper_id && anchor.quote) {
      open({
        kind: 'passage',
        eid: c.evidence_id,
        chunk: {
          vector_chunk_id: anchor.vector_chunk_id,
          paper_id: c.paper_id,
          paper_title: cards.find((x) => x.evidence_id === c.evidence_id)?.title || '',
          kind: 'paper',
          text: anchor.quote,
          anchor: anchor.quote,
        },
      })
      return
    }
    const source = r.chunks.find((x) => x.paper_id === c.paper_id)
    if (!r.preset && source && (!c.evidence_id || anchor)) {
      open({ kind: 'passage', eid: c.evidence_id || undefined, chunk: { ...source, anchor: anchor?.quote } })
      return
    }
    const study = r.strategies?.find(
      (s) => s.supporting_evidence.includes(c.evidence_id) && s.paper_ids.includes(c.paper_id),
    )
    if (
      study?.intervention_source &&
      study.result_source &&
      ['measure', 'result', 'interpretation', 'limit', 'transfer', 'inference'].includes(b.role || '')
    )
      open(
        passage(
          study,
          b.role !== 'measure' &&
            b.role !== 'inference' &&
            !(b.role === 'limit' && /同时实施/.test(b.originalText ?? b.text)),
        ),
      )
    else open({ kind: 'paper', id: c.evidence_id })
  }
  if (r.result_kind === 'evidence_retrieval')
    return (
      <>
        <h2 className="sectionTitle">{r.final_response}</h2>
        <SourceList r={r} open={open} compact evidence={evidence} />
      </>
    )
  if (!r.brief?.length)
    return (
      <>
        <CitedAnswer
          text={r.final_response}
          linked={(n, pos) => evidence.has(reference(r, n, pos) || '')}
          onCitation={(n, pos) => {
            const eid = reference(r, n, pos)
            if (eid) open({ kind: 'paper', id: eid })
            else {
              const item = cards.find((c) => r.paper_reference_numbers?.[c.paper_id] === n)
              if (item) open(openCard(item, r.chunks))
            }
          }}
        />
        {Array.from(new Set(r.strategies?.map((s) => s.design_intervention))).map((measure) => (
          <p key={measure}>
            {measure}{' '}
            {r.strategies
              .filter((s) => s.design_intervention === measure)
              .map((s, i) => (
                <button
                  className="link"
                  key={s.id}
                  onClick={() =>
                    open(
                      s.intervention_source && s.result_source
                        ? passage(s, false)
                        : { kind: 'paper', id: s.supporting_evidence[0] },
                    )
                  }
                >
                  {t('查看研究')} {i + 1}
                </button>
              ))}
          </p>
        ))}
      </>
    )
  const blocks = r.brief
  // Prior sessions have no paragraph map. Preserve their source bindings and order.
  const paragraphs = r.answer_paragraphs?.length ? r.answer_paragraphs : legacyParagraphs(blocks)
  const layout = paragraphs.flatMap(({ parts }) => {
    const groups: { parts: number[] }[] = []
    let length = 0
    for (const n of parts) {
      const b = blocks[n]
      if (!b) continue
      if (
        !groups.length ||
        length > 128 ||
        (['result', 'regulation', 'measure'].includes(b.role || '') && length > 64)
      ) {
        groups.push({ parts: [] })
        length = 0
      }
      groups.at(-1)!.parts.push(n)
      length += (b.originalText ?? b.text).length
    }
    return groups
  })
  return (
    <div className="reading">
      {layout.map(({ parts }, i) => {
        const group = parts.map((n) => blocks[n]).filter(Boolean)
        const strategies = group.flatMap((b) => b.strategy_ids || [])
        return (
          <div key={i} className={'paragraph' + (i === 0 ? ' first' : '')}>
            <p>
              {group.map((b, j) => (
                <span
                  key={j}
                  data-match={selected.includes(parts[j])}
                  data-priority={selected[0] === parts[j]}
                  className={b.path_id ? 'linkedClaim' : undefined}
                >
                  {j > 0 && en ? ' ' : ''}
                  {!r.preset && b.title && <strong className="noteTitle">{b.title}</strong>}
                  {prose(b)}
                  {'\u2060'}
                  {(b.inline_citations ?? b.citations).map((c) => (
                    <button
                      key={c.evidence_id}
                      className={'cite ' + (evidence.has(c.evidence_id) ? 'selected' : '')}
                      title={cards.find((x) => x.evidence_id === c.evidence_id)?.title}
                      aria-label={t('查阅引用 ') + c.number}
                      onClick={() => ref(c, b)}
                    >
                      {c.number}
                    </button>
                  ))}
                  {b.document_refs?.filter(safeRef).map((d) => (
                    <a
                      key={d.url}
                      className="cite"
                      target="_blank"
                      rel="noreferrer"
                      aria-label={t('查阅参考 ') + d.number}
                      title={d.label + ' · ' + d.detail}
                      href={d.url}
                    >
                      {t('参')}
                      {d.number}
                    </a>
                  ))}
                  {b.rules?.map(
                    (n) =>
                      r.regulations[n - 1] && (
                        <button
                          key={n}
                          className="cite"
                          aria-label={t('查阅规范 ') + n}
                          onClick={() => open({ kind: 'code', chunk: r.regulations[n - 1] })}
                        >
                          {t('规范')} {n}
                        </button>
                      ),
                  )}
                </span>
              ))}
            </p>
            {group.map((b, j) => (
              <Fragment key={j}>
                {b.role === 'guide' &&
                  b.source_url &&
                  /^https:\/\/www\.england\.nhs\.uk\/wp-content\/uploads\/2021\/05\/(?:HTM_08-01|HBN_00-01-2)\.pdf#page=\d+$/.test(
                    b.source_url,
                  ) && (
                    <a className="link guideLink" target="_blank" rel="noreferrer" href={b.source_url}>
                      {t('查阅 NHS England 原页 ↗')}
                    </a>
                  )}
                {b.source_url &&
                  ['case', 'abstract'].includes(b.role || '') &&
                  /^https:\/\/(?:www\.healthdesign\.org|www\.nationalacademies\.org|healthcaredesignmagazine\.com|europepmc\.org)\//.test(
                    b.source_url,
                  ) && (
                    <a className="link guideLink" target="_blank" rel="noreferrer" href={b.source_url}>
                      {b.source_label} ↗
                    </a>
                  )}
                {b.scan_id && /^[a-f0-9]{64}$/.test(b.scan_id) && (
                  <a className="link" target="_blank" rel="noreferrer" href={scanURL(b.scan_id)}>
                    {t('核对扫描原页')}
                  </a>
                )}
                {b.source_url === 'https://wjw.fj.gov.cn/jggk/csxx/ghyxxc/gzdt/202412/t20241231_6600821.htm' && (
                  <a className="link" target="_blank" rel="noreferrer" href={b.source_url}>
                    {t('查阅局部修订公告')}
                  </a>
                )}
              </Fragment>
            ))}
            {canSave &&
              strategies.map((id, j) => (
                <button className="minor" key={id} title={t('保存到项目')} onClick={() => save('strategy', id)}>
                  <Bookmark size={13} /> {t('保存')}
                  {strategies.length > 1 ? t('研究 ') + (j + 1) : t('措施')}
                </button>
              ))}
          </div>
        )
      })}
    </div>
  )
}
function legacyParagraphs(blocks: Block[]) {
  const out: { parts: number[] }[] = []
  let length = 0
  blocks.forEach((block, i) => {
    if (!out.length || block.role === 'measure' || block.role === 'regulation' || length > 235) {
      out.push({ parts: [] })
      length = 0
    }
    out.at(-1)!.parts.push(i)
    length += (block.originalText ?? block.text).length
  })
  return out
}
const titles = {
  sources: '参考来源',
  paper: '来源详情',
  regulations: '规范与参考资料',
  code: '规范片段',
  path: '路径来源',
  edge: '关系来源',
  node: '概念关联',
  passage: '来源详情',
}
export function Drawer({
  stack,
  setStack,
  r,
  save,
  canSave,
  onFollow,
}: {
  onFollow?: (text: string) => void
  stack: Sheet[]
  setStack: (s: Sheet[]) => void
  r: Result | null
  save: (kind: string, id: string) => void
  canSave: boolean
}) {
  const { t, en } = useLanguage()
  const sheet = stack.at(-1)!
  const drill: Open = (s) => setStack([...stack, s])
  const paper = (id: string) => drill({ kind: 'paper', id })
  const net = r?.semantic_graph
  const name = (id: string) =>
    label(
      net?.nodes.find((n) => n.id === id),
      en,
    ) || id
  const path = sheet.kind === 'path' ? sheet.path : null
  const edges =
    sheet.kind === 'edge'
      ? [sheet.edge]
      : path?.ordered_edge_ids.map((id) => net?.edges.find((e) => e.id === id)) || []
  const strat =
    sheet.kind === 'passage' &&
    sheet.strategy &&
    (r?.strategies?.find((x) => x.id === sheet.strategy?.id) || sheet.strategy)
  const excerpt =
    sheet.kind === 'paper' ? r?.findings?.find((f) => f.evidence_id === sheet.id)?.exact_quote : undefined
  const samePaper = sheet.kind === 'paper' && r?.evidence_items?.find((e) => e.evidence_id === sheet.id)?.paper_id
  const related = samePaper ? r?.evidence_items?.filter((e) => e.paper_id === samePaper) || [] : []
  const citedOnPath = new Set(
    r?.brief
      ?.filter((b) => !path || b.path_id === path.id)
      .flatMap((b) => b.path_sources || b.citations.map((c) => c.evidence_id)),
  )
  const subject = path
    ? [name(path.ordered_node_ids[0]), name(path.ordered_node_ids.at(-1)!)].join(t('与', ' and '))
    : sheet.kind === 'node'
      ? label(sheet.node, en)
      : sheet.kind === 'edge'
        ? name(sheet.edge.source) + t('与', ' and ') + name(sheet.edge.target)
        : ''
  const study = strat ? r?.evidence_items?.find((e) => e.evidence_id === strat.supporting_evidence[0]) : undefined
  const studyNote = strat && r?.applicability_notes?.[strat.supporting_evidence[0]]
  return (
    <aside
      className="inspector"
      role="complementary"
      aria-label={titles[sheet.kind] === '来源详情' ? t('来源详情', 'Source details') : t(titles[sheet.kind])}
    >
      <div className="sheetHead">
        {stack.length > 1 && (
          <button aria-label={t('返回上一级')} onClick={() => setStack(stack.slice(0, -1))}>
            <ArrowLeft size={18} />
          </button>
        )}
        <strong>
          {titles[sheet.kind] === '来源详情' ? t('来源详情', 'Source details') : t(titles[sheet.kind])}
        </strong>
        <button aria-label={t('关闭详情')} onClick={() => setStack([])}>
          <X size={19} />
        </button>
      </div>
      {stack[0].kind === 'sources' && r && (
        <div className="sheetBody" hidden={sheet.kind !== 'sources'}>
          <SourceList r={r} open={drill} />
        </div>
      )}
      <div
        className="sheetBody"
        hidden={sheet.kind === 'sources'}
        key={sheet.kind + stack.length + ('id' in sheet ? sheet.id : '')}
      >
        {sheet.kind === 'paper' && (
          <>
            {related.length > 1 && (
              <div className="anchorTabs">
                {related.map((c, i) => (
                  <button
                    key={c.id}
                    aria-pressed={c.evidence_id === sheet.id}
                    onClick={() => setStack([...stack.slice(0, -1), openCard(c, r?.chunks)])}
                  >
                    {c.evidence_id ? t('摘录') : t('原文')} {i + 1}
                  </button>
                ))}
              </div>
            )}
            {canSave && (
              <button className="link save" onClick={() => save('evidence', sheet.id)}>
                <Bookmark size={14} />
                {t('保存证据')}
              </button>
            )}
            {r?.preset ? (
              <EvidencePanel id={sheet.id} excerpt={excerpt} note={r.applicability_notes?.[sheet.id]} />
            ) : (
              <Reader row={r?.chunks.find((x) => x.evidence_id === sheet.id)} />
            )}
          </>
        )}
        {sheet.kind === 'passage' && (
          <>
            {strat && (
              <>
                {r?.preset && (
                  <StudyConditions
                    context={study?.research_context}
                    population={study?.population}
                    design={study?.study_design || strat.study_design}
                    note={studyNote || undefined}
                    unknown={strat.applicability?.unknown}
                    comparator={strat.comparator}
                    measurement={strat.measurement}
                  />
                )}{' '}
                <div className="anchorTabs">
                  {[t('实施原文'), t('结果原文')].map((s, i) => (
                    <button
                      key={s}
                      className={
                        sheet.chunk.anchor === (i ? strat.result_source : strat.intervention_source)?.quote
                          ? 'active'
                          : ''
                      }
                      onClick={() => setStack([...stack.slice(0, -1), passage(strat, !!i)])}
                    >
                      {s}
                    </button>
                  ))}
                  <button onClick={() => paper(strat.supporting_evidence[0])}>{t('文献信息')}</button>
                </div>
              </>
            )}
            {canSave && (
              <button className="link save" onClick={() => save('source', sheet.chunk.vector_chunk_id)}>
                {t('保存原文')}
              </button>
            )}
            {r?.preset ? (
              <SourcePanel
                key={sheet.chunk.vector_chunk_id + sheet.chunk.anchor}
                chunk={sheet.chunk}
                query={r.query}
              />
            ) : (
              <Reader
                row={{
                  ...sheet.chunk,
                  ...r?.chunks.find((x) => x.vector_chunk_id === sheet.chunk.vector_chunk_id),
                  anchor: sheet.chunk.anchor,
                }}
              />
            )}{' '}
          </>
        )}
        {sheet.kind === 'code' &&
          (r?.preset ? <RegulationPanel chunk={sheet.chunk} /> : <Reader row={sheet.chunk} />)}
        {sheet.kind === 'regulations' && <Regulations rows={r?.regulations || []} open={drill} />}
        {sheet.kind === 'node' && (
          <>
            <h2>{label(sheet.node, en)}</h2>
            {!en && <p>{sheet.node.name}</p>}
            {net?.edges
              .filter((e) => e.sources.length && [e.source, e.target].includes(sheet.node.id))
              .map((e) => (
                <button className="sourceRow" key={e.id} onClick={() => drill({ kind: 'edge', edge: e })}>
                  {name(e.source)} → {name(e.target)} <ChevronRight size={16} />
                </button>
              ))}
          </>
        )}
        {path && (
          <>
            <h2>{pathName(path, en)}</h2>
            <p>{path.ordered_node_ids.map(name).join(' → ')}</p>
            <p className="caption">
              {path.path_type === 'multi_hop_synthesized'
                ? t(
                    '各跳分别有研究来源，整条路径仍是假设，需要验证。',
                    'Each link has its own sources. The combined path is a hypothesis requiring validation.',
                  )
                : path.path_type === 'multi_hop_native'
                  ? t(
                      '由同一证据单元的有向关系重构，尚不能证明完整因果机制。',
                      'Reconstructed from directed links in one evidence unit. This does not establish a causal mechanism.',
                    )
                  : t('来自原始研究单元的直接关联。', 'Direct link from a source evidence unit.')}
            </p>
          </>
        )}
        {subject && onFollow && (
          <button
            className="link"
            onClick={() =>
              onFollow(
                en
                  ? 'What evidence supports ' + subject + ' in nursing units, and what limits its applicability?'
                  : '在护理单元中，' + subject + '有哪些研究依据？哪些条件会影响这些结论的适用性？',
              )
            }
          >
            {t('继续追问')} <ArrowUpRight size={14} />
          </button>
        )}
        {edges.map((edge, i) => {
          if (!edge) return null
          const ids =
            path?.path_type === 'multi_hop_native'
              ? path.full_path_evidence_ids || []
              : path?.evidence_ids_by_hop[i]
          const groups = new Map<string, typeof edge.sources>()
          for (const source of [...edge.sources].sort(
            (a, b) => Number(citedOnPath.has(b.evidence_id)) - Number(citedOnPath.has(a.evidence_id)),
          )) {
            if (ids && !ids.includes(source.evidence_id)) continue
            groups.set(source.paper_id, [...(groups.get(source.paper_id) || []), source])
          }
          const papers = Array.from(groups.values())
          const render = (rows: typeof edge.sources) => (
            <div key={rows[0].paper_id}>
              <button onClick={() => paper(rows[0].evidence_id)}>
                <small>
                  {rows[0].year || t('年份未知')} · {rows[0].research_context || t('场景未报告')}
                </small>
                {rows[0].title || rows[0].paper_id} <ArrowUpRight size={14} />
              </button>
              {rows.length > 1 && (
                <details>
                  <summary>
                    {t('同篇其他摘录 ·')} {rows.length - 1}
                  </summary>
                  {rows.slice(1).map((s, j) => (
                    <button key={s.evidence_id} onClick={() => paper(s.evidence_id)}>
                      {t('摘录')} {j + 2} · {s.research_context || s.population || t('查看原文')}
                    </button>
                  ))}
                </details>
              )}
            </div>
          )
          return (
            <section key={edge.id} className="hop">
              <h3>
                {path && i + 1 + '. '}
                {name(edge.source)} → {name(edge.target)}
              </h3>
              <small>
                {relation(edge, en)} · {t('直接研究关联', 'Direct study link')}
              </small>
              {papers.slice(0, 3).map(render)}
              {papers.length > 3 && (
                <details>
                  <summary>
                    {t('其余')} {papers.length - 3} {t('篇研究')}
                  </summary>
                  {papers.slice(3).map(render)}
                </details>
              )}
            </section>
          )
        })}
      </div>
    </aside>
  )
}
export function Regulations({ rows, open }: { rows: Chunk[]; open: Open }) {
  const { t } = useLanguage()
  return (
    <div className="sources">
      {rows.map((c, i) => (
        <button className="sourceRow" key={c.vector_chunk_id + i} onClick={() => open({ kind: 'code', chunk: c })}>
          <FileText size={16} />
          <span>
            {t('规范')} {i + 1} · {c.paper_title}
            <small>
              {c.clause_view?.section_path.join(' › ')}{' '}
              {c.clause_view?.page
                ? t('第 ') + c.clause_view.page + t(' 页')
                : c.page_start
                  ? t('第 ') +
                    c.page_start +
                    (c.page_end && c.page_end !== c.page_start ? '–' + c.page_end : '') +
                    t(' 页')
                  : t('页码未知')}
              {/草案|征求意见|资料集|送审/.test(c.paper_title) ? t(' · 草案或参考资料') : ''}
            </small>
          </span>
          <ChevronRight size={14} />
        </button>
      ))}
    </div>
  )
}
