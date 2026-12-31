import { catalog, replay } from './archive'
import samples from './samples.json'
import {
  graph,
  seeksStandard,
  search,
  fuse,
  uniqueStudies,
  prompt,
  validate,
  candidate,
  type Source,
  type Sentence,
} from './engine'
import type { Result } from './Review'
import type { ProjectRecord, ProjectItem } from './WorkspaceViews'
export const pages = import.meta.env.MODE === 'pages'
const uid = () => crypto.randomUUID()
type Run = Result & { project_id?: string }
type Saved = Run | (Pick<Run, 'run_id' | 'session_id' | 'project_id' | 'query'> & { preset: string })
async function hydrate(run: Saved): Promise<Run> {
  if ('chunks' in run) return run
  const result = await replay(run.preset)
  if (result.query !== run.query) throw Error('Case changed')
  return { ...run, ...result }
}
type State = {
  runs: Saved[]
  titles: Record<string, string>
  projects: ProjectRecord[]
  items: (ProjectItem & { project: string })[]
}
const key = 'evia.workspace.v2'
function read(): State {
  return JSON.parse(sessionStorage.getItem(key) || 'null') || { runs: [], titles: {}, projects: [], items: [] }
}
const write = (state: State) => sessionStorage.setItem(key, JSON.stringify(state))
const json = (v: unknown) => Response.json(v)
type ResponseData = { rows: Source[]; flags: string[]; sentences: Sentence[] }
type OnDevice = {
  availability: (opts: object) => Promise<string>
  create: (
    opts: object,
  ) => Promise<{ prompt: (s: string, opts: { signal: AbortSignal }) => Promise<string>; destroy: () => void }>
}
async function retrieve(
  query: string,
  en: boolean,
  generate: boolean,
  signal?: AbortSignal | null,
): Promise<ResponseData> {
  if (!pages) {
    const res = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Evia': '1' },
      body: JSON.stringify({ query, en, generate }),
      signal,
    })
    if (!res.ok) throw Error()
    return res.json()
  }
  const standard = seeksStandard(query)
  const rows = standard ? [] : uniqueStudies(fuse([search(samples, query)]))
  const flags = ['No reranker · RRF fallback']
  let sentences: Sentence[] = []
  const ai = (globalThis as typeof globalThis & { LanguageModel?: OnDevice }).LanguageModel
  if (generate && rows.length && en && sessionStorage.getItem('evia.device') === 'on') {
    const opts = { expectedOutputs: [{ type: 'text', languages: ['en'] }] }
    try {
      if (ai && (await ai.availability(opts)) === 'available') {
        const session = await ai.create(opts)
        try {
          const timeout = AbortSignal.timeout(15000)
          sentences = validate(
            await session.prompt(prompt(query, rows, en), {
              signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
            }),
            rows,
          )
        } finally {
          session.destroy()
        }
      } else flags.push('On-device AI unavailable')
    } catch {
      flags.push('On-device AI unavailable')
    }
  }
  return { rows, sentences, flags }
}
const searchOnly = /find (studies|sources)|list (studies|sources)|检索|找文献|列出文献/i
function answer(query: string, en: boolean, data: ResponseData, session_id: string, project_id?: string): Run {
  const { rows, sentences, flags } = data
  const tr = (a: string, b: string) => (en ? a : b)
  const extract = searchOnly.test(query)
  const design = /design|reduce|intervention|^how (can|to|should)|improve|改造|设计|措施|如何|策略/i.test(query)
  const { semantic_graph, knowledge_paths } = graph(rows)
  const paper_reference_numbers = Object.fromEntries(rows.map((r, i) => [r.paper_id, i + 1]))
  const evidence_items = rows.map((r) => ({
    id: r.vector_chunk_id,
    chunk_id: r.vector_chunk_id,
    evidence_id: r.evidence_id,
    paper_id: r.paper_id,
    title: r.paper_title,
    authors: r.authors,
    year: r.paper_year,
    original_text: !en && r.zh ? r.zh : r.text,
    concepts: [],
    relevance_score: r.score || 0,
    reranker_score: r.reranker_score,
    retrieval_sources: [r.kind],
  }))
  const brief: NonNullable<Result['brief']> = []
  function add(i: number, text: string, title = '', quote?: string) {
    const r = rows[i]
    const path = knowledge_paths.find(
      (p) => p.hop_count === 1 && p.full_path_evidence_ids?.includes(r.evidence_id || ''),
    )
    brief.push({
      title,
      text,
      citations: [{ number: i + 1, evidence_id: r.evidence_id || '', paper_id: r.paper_id }],
      path_id: path?.id,
      method_source: quote ? { vector_chunk_id: r.vector_chunk_id, paper_id: r.paper_id, quote } : undefined,
    })
  }
  if (!extract) {
    if (sentences.length) for (const s of sentences) add(s.index - 1, s.text, '', s.quote)
    else
      rows.forEach((r, i) =>
        add(i, !en && r.zh ? r.zh : r.text.slice(0, 460) + (r.text.length > 460 ? '…' : ''), r.paper_title),
      )
  }
  const criteria: Result['criteria'] = []
  const strategies: Result['strategies'] = []
  if (design && !extract && rows.length) {
    rows.forEach((r, i) => {
      const pair = candidate(r)
      if (!pair) return
      const target = r.relations!.find(([, x, , y]) => x === 'Design_Element' && y === 'Outcome')![2]
      const id = r.evidence_id!,
        criterion = tr('Evaluate ', '评估') + target
      const anchor = (quote: string) => ({
        paper_id: r.paper_id,
        vector_chunk_id: r.vector_chunk_id,
        page_start: r.page_start,
        quote,
      })
      criteria.push({ id, description: criterion, evidence_ids: [id] })
      strategies.push({
        id,
        title: r.paper_title,
        design_objective: criterion,
        design_target: target,
        design_intervention: pair.measure,
        expected_effect: 'unknown',
        applicable_context: 'unknown',
        supporting_evidence: [id],
        support_scope: 'single unit',
        limitations: 'Review required',
        verification_status: 'paired passages',
        criterion_ids: [id],
        paper_ids: [r.paper_id],
        source_chunk_ids: [r.vector_chunk_id],
        intervention_source: anchor(pair.measure),
        result_source: anchor(pair.result),
      })
      add(i, criterion, tr('Design criterion', '设计要求'), pair.result)
      add(i, pair.measure, tr('Candidate strategy · review required', '候选策略 · 需复核'), pair.measure)
      brief.at(-1)!.strategy_ids = [id]
    })
  }
  const uncertainties = []
  if (design && !strategies.length && rows.length)
    uncertainties.push(
      tr(
        'No paired intervention and result passages were verified. No design strategy is proposed.',
        '未核实配对的干预与结果原文，暂不提出设计策略。',
      ),
    )
  if (sentences.length)
    uncertainties.push(tr('AI draft. Check each passage before use.', 'AI 草稿，请逐条核对原文。'))
  const final_response = !rows.length
    ? tr(
        'No matching source. Try daylight, noise or shared rooms, or search your own library.',
        '未找到匹配来源。可尝试采光、噪声、多人间，或检索自有资料。',
      )
    : extract
      ? tr('Sources found', '检索结果') + ' · ' + rows.length
      : brief.map((b) => b.text + ' [' + b.citations[0].number + ']').join('\n')
  return {
    query,
    session_id,
    project_id,
    run_id: uid(),
    criteria,
    strategies,
    chunks: rows,
    regulations: rows.filter((x) => x.kind === 'standard'),
    brief,
    final_response,
    evidence_items,
    uncertainties,
    paper_reference_numbers,
    semantic_graph,
    knowledge_paths,
    result_kind: extract ? 'evidence_retrieval' : strategies.length ? 'design_strategy' : 'knowledge_question',
    mode: extract ? 'search' : sentences.length ? (pages ? 'device' : 'model') : 'extracts',
    flags,
  }
}
export async function api(url: string, init: RequestInit = {}): Promise<Response> {
  const [, , resource, id, sub] = url.split('?')[0].split('/')
  const body = JSON.parse(String(init.body || '{}'))
  const en = document.documentElement.lang === 'en'
  const state = read()
  const run = (id: string) => state.runs.find((x) => x.run_id === id)
  const date = new Date().toLocaleDateString()
  if (resource === 'chat') {
    const preset = pages && (await catalog()).cases.find((item) => item.query === body.query.trim())
    if (preset) {
      const record = {
        preset: preset.id,
        query: preset.query,
        run_id: uid(),
        session_id: body.session_id || uid(),
        project_id: body.project_id,
      }
      const result = await hydrate(record)
      init.signal?.throwIfAborted()
      state.runs.push(record)
      write(state)
      return new Response('event: result\ndata: ' + JSON.stringify(result) + '\n\n')
    }
    const prev =
      state.runs.find((x) => x.run_id === body.previous_run) ||
      state.runs.filter((x) => x.session_id === body.session_id).at(-1)
    const ordinal = body.query.match(/(?:source\s*|reference\s*|第\s*|\[)(\d+)/i)?.[1]
    const ref = prev && 'chunks' in prev ? prev.chunks[Number(ordinal) - 1] : undefined
    const follow = /^(and |what about|how about|why|more|why\?|还有|为什么|那么|继续|这)/i.test(body.query)
    const project = state.projects.find((p) => p.id === body.project_id)
    const query = (
      body.query +
      ' ' +
      (follow ? prev?.query || '' : '') +
      ' ' +
      Object.values(project?.context || {}).join(' ')
    ).slice(0, 2500)
    const data =
      ordinal && prev && !prev.preset
        ? { rows: ref ? [ref] : [], sentences: [], flags: ['Displayed source order'] }
        : await retrieve(query, en, !searchOnly.test(body.query), init.signal)
    data.rows = uniqueStudies(data.rows)
    init.signal?.throwIfAborted()
    const result = answer(body.query, en, data, body.session_id || uid(), body.project_id)
    state.runs.push(result)
    write(state)
    return new Response('event: result\ndata: ' + JSON.stringify(result) + '\n\n')
  }
  if (resource === 'evidence') return json({ chunks: (await retrieve(body.query, en, false)).rows })
  if (resource === 'runs') {
    const saved = run(id)
    return saved ? json(await hydrate(saved)) : new Response(null, { status: 404 })
  }
  if (resource === 'projects') {
    if (sub === 'items') {
      if (init.method === 'POST') {
        const saved = run(body.run_id)
        const r = saved && (await hydrate(saved))
        const src = r?.chunks.find(
          (x) => x.evidence_id === body.reference_id || x.vector_chunk_id === body.reference_id,
        )
        state.items.unshift({
          ...body,
          id: uid(),
          project: id,
          created_at: date,
          payload: {
            query: r?.query,
            paper_title:
              src?.paper_title || r?.evidence_items?.find((e) => e.evidence_id === body.reference_id)?.title,
          },
        })
        write(state)
      }
      return json({ items: state.items.filter((x) => x.project === id) })
    }
    if (init.method === 'POST') {
      const p = { ...body, id: uid(), created_at: date }
      state.projects.unshift(p)
      write(state)
      return json(p)
    }
    return json({ projects: state.projects })
  }
  if (resource === 'sessions') {
    if (init.method === 'PATCH') {
      state.titles[id] = body.title
      write(state)
      return json({})
    }
    if (init.method === 'DELETE' && (id || body.confirm === 'clear-history')) {
      state.runs = state.runs.filter((x) => id && x.session_id !== id)
      state.items = state.items.filter((x) => x.run_id && run(x.run_id))
      if (id) delete state.titles[id]
      else state.titles = {}
      write(state)
      return json({})
    }
    const runs = state.runs.filter((x) => x.session_id === id)
    if (id)
      return json({
        runs: await Promise.all(runs.map(hydrate)),
        project: state.projects.find((p) => p.id === runs[0]?.project_id),
      })
    const recent = new Map<string, Saved>()
    for (const r of state.runs) {
      recent.delete(r.session_id)
      recent.set(r.session_id, r)
    }
    return json({
      sessions: [...recent.values()]
        .reverse()
        .map((r) => ({ session_id: r.session_id, title: state.titles[r.session_id], last_query: r.query })),
    })
  }
  return new Response(null, { status: 404 })
}
