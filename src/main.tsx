import { PresetGallery } from './PresetGallery'
import { Replay, catalog } from './archive'
import { api, pages } from './client'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Copy,
  FileCheck2,
  Globe2,
  Menu,
  MessageSquare,
  Network,
  Square,
  SquarePen,
  LayoutGrid,
  Volume2,
  Sun,
  Columns2,
  X,
} from 'lucide-react'
import './style.css'
import './product.css'
import { Projects, EvidenceLibrary, type ProjectRecord, type ProjectItem } from './WorkspaceViews'
import { GraphCanvas, type GraphData, type KnowledgePath } from './GraphCanvas'
import { Answer, Drawer, documents, type Result, type Sheet } from './Review'
import { Language, preference, useLanguage, useDisplay } from './i18n'
import { supported, target, links, matches, reference, type Selection } from './linking'
import { useViewport } from './viewport'
import { Wordmark } from './Wordmark'
import { HistoryRail } from './HistoryRail'
const examples = [
  [
    Volume2,
    '骨科病房安静时段的研究如何评估噪声与睡眠？',
    'What does quiet time research tell us about ward noise and sleep?',
  ],
  [Sun, '病房自然采光与患者康复有哪些研究证据？', 'What evidence links daylight in patient rooms to recovery?'],
  [Columns2, '比较单人病房与多人病房对睡眠的影响。', 'Compare how single and shared rooms affect patient sleep.'],
] as const
const phases: Record<string, string> = {
  understand: '理解设计目标',
  mapping: '匹配空间与环境要素',
  graph: '查找相关研究',
  documents: '查找相关研究原文',
  assess: '比较研究条件与结果',
  fusion: '筛选可引用来源',
  respond: '组织回答',
  source: '核对原文位置',
  general: '准备回答',
}
const kinds: Record<string, string> = {
  design_strategy: '设计建议',
  evidence_comparison: '研究比较',
  relationship_exploration: '关系探索',
  evidence_retrieval: '研究证据',
  knowledge_question: '研究解读',
  source_verification: '原文核对',
  regulation_retrieval: '规范核查',
}
const empty: GraphData = { nodes: [], edges: [] }
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const small = () => matchMedia('(max-width: 959px)').matches
function App() {
  useViewport()
  const [lang, change] = useState(preference)
  useLayoutEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'
    try {
      localStorage.setItem('evia.locale', lang)
    } catch {}
  }, [lang])
  return (
    <Language.Provider value={lang}>
      <Studio switchLanguage={() => change(lang === 'zh' ? 'en' : 'zh')} />
    </Language.Provider>
  )
}
function Studio({ switchLanguage }: { switchLanguage: () => void }) {
  const { t, en } = useLanguage()
  const galleryPosition = useRef({ filter: 0, scroll: 0 })
  const [device, setDevice] = useState(() => sessionStorage.getItem('evia.device') === 'on')
  const [view, page] = useState('chat'),
    [menu, showMenu] = useState(false)
  const [runs, history] = useState<Result[]>([]),
    [index, choose] = useState(-1)
  const raw = runs[index] || null
  const session = raw?.session_id
  const [project, setProject] = useState<ProjectRecord | null>(null)
  const [stack, setStack] = useState<Sheet[]>([]),
    [draft, write] = useState('')
  const [busy, loading] = useState(false),
    [query, submitted] = useState(''),
    [phase, stage] = useState('')
  const [graph, subgraph] = useState(empty),
    [paths, route] = useState<KnowledgePath[]>([])
  const [active, pick] = useState<Selection>(),
    [show, toggle] = useState(true),
    [full, expand] = useState(false)
  const [pulse, light] = useState<Selection>()
  const [split, setSplit] = useState<number>(),
    [notice, say] = useState('')
  const [mobile, resize] = useState(small)
  useLayoutEffect(() => {
    expand(false)
    toggle(!mobile)
  }, [mobile])
  const dock = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = dock.current
    if (!el) return
    const observer = new ResizeObserver(() =>
      el.closest<HTMLElement>('.studio')?.style.setProperty('--dock', el.offsetHeight + 'px'),
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [view, !!raw || busy])
  const abort = useRef<AbortController | null>(null),
    scroll = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    epoch = useRef(0)
  const animation = useRef<number[]>([])
  const { display: r, pending } = useDisplay(raw)
  const top = stack.at(-1)
  const welcome = !raw && !busy
  const home = view === 'chat' && welcome
  const net = useMemo(() => supported(graph, paths), [graph, paths])
  const hasGraph = !!net.nodes.length && view === 'chat'
  const visible = hasGraph && show
  const kind = r?.result_kind || ''
  const ratio = split ?? (kind === 'relationship_exploration' ? 44 : kind === 'evidence_retrieval' ? 55 : 51)
  const selected = raw && !busy ? matches(raw, active || pulse) : []
  const evidence = links(net, net.paths, active || pulse).evidence
  const relatedCards = (raw?.evidence_items || []).filter((c) => c.evidence_id && evidence.has(c.evidence_id))
  const cardLink = kind === 'evidence_retrieval' && relatedCards.length > 0
  const legacyLink =
    raw &&
    !raw.brief?.length &&
    Array.from((raw.final_response || '').matchAll(/\[(\d+)\]/g)).some((m, i) =>
      evidence.has(reference(raw, +m[1], i) || ''),
    )
  const readingPosition = useRef<{ paragraph: number; offset: number } | undefined>(undefined)
  function rememberPosition() {
    const el = scroll.current
    if (!el || el.scrollTop < 10) {
      readingPosition.current = undefined
      return
    }
    const y = el.getBoundingClientRect().top
    const items = Array.from(el.querySelectorAll('.paragraph,.sourceRow'))
    const paragraph = items.findIndex((item) => item.getBoundingClientRect().bottom > y)
    if (paragraph >= 0)
      readingPosition.current = { paragraph, offset: items[paragraph].getBoundingClientRect().top - y }
  }
  useLayoutEffect(() => {
    const el = scroll.current,
      pos = readingPosition.current
    if (!el || !pos) return
    const item = el.querySelectorAll('.paragraph,.sourceRow')[pos.paragraph]
    if (item) el.scrollTop += item.getBoundingClientRect().top - el.getBoundingClientRect().top - pos.offset
  }, [en, pending])
  const stopAnimation = () => {
    light(undefined)
    animation.current.forEach(clearTimeout)
    animation.current = []
  }
  useEffect(() => {
    const size = () => resize(small())
    window.addEventListener('resize', size)
    return () => {
      stopAnimation()
      window.removeEventListener('resize', size)
    }
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => say(''), 4200)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || menu) return
      if (top) changeSheet(stack.slice(0, -1))
      else if (full) expand(false)
      else if (mobile && visible) toggle(false)
      else select()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  })
  useLayoutEffect(() => {
    readingPosition.current = undefined
    scroll.current?.scrollTo({ top: 0 })
  }, [query, view, index])
  useLayoutEffect(() => {
    const el = input.current
    if (!el) return
    const fit = () => {
      el.style.height = 'auto'
      if (draft) el.style.height = el.scrollHeight + 'px'
      if (welcome && el === document.activeElement && small()) {
        el.parentElement?.scrollIntoView({ block: 'nearest' })
      }
    }
    fit()
    window.addEventListener('resize', fit)
    window.visualViewport?.addEventListener('resize', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.visualViewport?.removeEventListener('resize', fit)
    }
  }, [draft, welcome, view, en])
  function locate() {
    requestAnimationFrame(() => {
      const el =
        scroll.current?.querySelector<HTMLElement>('[data-priority="true"]') ||
        scroll.current?.querySelector<HTMLElement>('[data-match="true"]')
      el?.scrollIntoView({ block: 'center', behavior: reduce() ? 'instant' : 'smooth' })
    })
  }
  function select(s?: Selection) {
    stopAnimation()
    pick(s)
    if (s && !busy) {
      setStack([])
      if (!mobile) locate()
    }
  }
  const graphOrigin = useRef<Selection | undefined>(undefined)
  function changeSheet(next: Sheet[]) {
    if (!stack.length && mobile && visible) graphOrigin.current = active
    if (stack.length && !next.length && mobile && visible) pick(graphOrigin.current)
    setStack(next)
    const s = next.at(-1)
    if (!s || view !== 'chat') return
    if (s.kind === 'passage' && !s.eid) {
      stopAnimation()
      pick(undefined)
      return
    }
    const anchor = target(s)
    if (anchor) {
      stopAnimation()
      pick(anchor)
      if (!mobile && hasGraph) toggle(true)
    }
  }
  const open = (sheet: Sheet) => changeSheet([sheet])
  useEffect(() => {
    if (!pages) return
    const id = new URLSearchParams(location.search).get('case')
    if (!id) return
    const current = epoch.current
    catalog()
      .then(({ cases }) => {
        const match = cases.find((item) => item.id === id)
        if (match && current === epoch.current) ask(match.query)
      })
      .catch(() => say('回答未完成，请检查连接后重试'))
  }, [])
  function address(id?: string) {
    if (!pages) return
    const url = new URL(location.href)
    if (id) url.searchParams.set('case', id)
    else url.searchParams.delete('case')
    window.history.replaceState(null, '', url)
  }
  function fresh(p: ProjectRecord | null = null) {
    stopAnimation()
    address()
    epoch.current++
    abort.current?.abort()
    loading(false)
    page('chat')
    showMenu(false)
    setStack([])
    history([])
    choose(-1)
    write('')
    submitted('')
    setProject(p)
    toggle(!small())
    expand(false)
    subgraph(empty)
    route([])
    pick(undefined)
  }
  function display(data: Result, i: number, animate = false) {
    stopAnimation()
    address(data.preset)
    choose(i)
    submitted(data.query)
    subgraph(data.semantic_graph || empty)
    route(data.knowledge_paths || [])
    if (!animate) {
      toggle(!small())
      expand(false)
    }
    pick(undefined)
    setStack([])
    if (animate && !reduce()) {
      const highlights: Selection[] = []
      for (const b of data.brief || []) {
        const id = b.citations[0]?.evidence_id
        const s: Selection | undefined = b.path_id
          ? { kind: 'path', id: b.path_id }
          : id
            ? { kind: 'paper', id }
            : undefined
        if (
          s &&
          !highlights.some((x) => x.id === s.id) &&
          links(data.semantic_graph || empty, data.knowledge_paths || [], s).edges.length
        )
          highlights.push(s)
      }
      highlights
        .slice(0, 4)
        .forEach((s, j) => animation.current.push(window.setTimeout(() => light(s), 180 + j * 620)))
      animation.current.push(window.setTimeout(() => light(undefined), Math.min(highlights.length, 4) * 620 + 230))
    }
  }
  async function restore(id: string) {
    if (busy) return
    const key = ++epoch.current
    const res = await api('/api/sessions/' + encodeURIComponent(id))
    if (!res.ok) throw Error()
    const d = await res.json()
    if (key !== epoch.current) return
    if (!d.runs?.length) throw Error()
    fresh(d.project)
    history(d.runs)
    display(d.runs.at(-1), d.runs.length - 1)
  }
  async function saved(i: ProjectItem, p: ProjectRecord) {
    fresh(p)
    if (i.run_id) {
      const key = epoch.current
      const res = await api('/api/runs/' + encodeURIComponent(i.run_id) + '/trace').catch(() => null)
      if (key !== epoch.current) return
      if (!res?.ok) return say('该回答暂时无法打开')
      const d = await res.json()
      history([d])
      display(d, 0)
      if (i.kind === 'evidence') open({ kind: 'paper', id: i.reference_id })
      if (i.kind === 'source') {
        const chunk = d.chunks.find((x: import('./WorkspaceViews').Chunk) => x.vector_chunk_id === i.reference_id)
        if (chunk) open({ kind: 'passage', chunk })
      }
      if (i.kind === 'strategy') {
        const s = d.strategies?.find((s: { id: string }) => s.id === i.reference_id)
        if (s) open({ kind: 'paper', id: s.supporting_evidence[0] })
      }
    }
  }
  async function save(kind: string, id: string) {
    if (!r || !project) return
    const res = await api('/api/projects/' + project.id + '/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, reference_id: id, run_id: r.run_id }),
    }).catch(() => null)
    say(res?.ok ? '已收藏到项目' : '保存失败，请重试')
  }
  async function ask(value = draft) {
    if (busy || !value.trim()) return
    if (mobile) input.current?.blur()
    const key = ++epoch.current
    const ctrl = new AbortController()
    abort.current = ctrl
    setStack([])
    submitted(value)
    loading(true)
    write('')
    stage(pages ? t('正在读取…', 'Loading…') : '理解设计目标')
    stopAnimation()
    toggle(!small())
    expand(false)
    pick(undefined)
    route([])
    subgraph(empty)
    showMenu(false)
    scroll.current?.scrollTo({ top: 0 })
    let incoming: Result | undefined
    try {
      const res = await api('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          query: value,
          previous_run: raw?.run_id,
          mode: 'auto',
          session_id: session,
          project_id: project?.id,
        }),
      })
      if (!res.ok || !res.body) throw Error()
      const reader = res.body.getReader(),
        decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const part = await reader.read()
        if (part.done) break
        if (key !== epoch.current) return
        buffer += decoder.decode(part.value, { stream: true })
        let at
        while ((at = buffer.indexOf('\n\n')) >= 0) {
          const frame = buffer.slice(0, at)
          buffer = buffer.slice(at + 2)
          const event = frame.match(/^event: (.+)$/m)?.[1],
            raw = frame.match(/^data: (.+)$/m)?.[1]
          if (!raw) continue
          const d = JSON.parse(raw)
          if (event === 'phase_started') stage(phases[d.name] || '整理研究')
          if (event === 'concept_mapped') {
            subgraph({ nodes: d.concepts, edges: [] })
          }
          if (event === 'semantic_subgraph_ready') subgraph(d)
          if (event === 'verified_paths') {
            route(d.paths)
          }
          if (event === 'result') incoming = d
          if (event === 'error') throw Error()
        }
      }
      if (!incoming) throw Error()
      if (key !== epoch.current) return
      history([...runs, incoming])
      display(incoming, runs.length, true)
    } catch {
      if (key !== epoch.current) return
      say(ctrl.signal.aborted ? '已停止等待，问题已保留' : '回答未完成，请检查连接后重试')
      write((current) => current || value)
      if (raw) display(raw, index)
      else {
        submitted('')
        subgraph(empty)
        route([])
      }
    } finally {
      if (key === epoch.current) loading(false)
    }
  }
  function explore(id: string) {
    select({ kind: 'path', id })
    toggle(true)
  }
  function adjust(p: number) {
    setSplit(Math.max(35, Math.min(65, Math.round(p))))
  }
  const composer = (
    <form
      className="inputBox"
      onSubmit={(e) => {
        e.preventDefault()
        ask()
      }}
    >
      <textarea
        aria-label={t('设计问题', 'Design question')}
        ref={input}
        rows={1}
        enterKeyHint="send"
        maxLength={2000}
        placeholder={
          pages
            ? t('检索笔记，如噪声、采光…', 'Search notes on noise, daylight, rooms…')
            : welcome
              ? t('想探讨什么设计问题？', 'What design question are you exploring?')
              : t('继续追问，或补充设计条件…', 'Ask a follow-up…')
        }
        value={draft}
        onChange={(e) => write(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault()
            ask()
          }
        }}
      />
      {busy ? (
        <button
          type="button"
          key="cancel"
          className="submitQ"
          aria-label={t('停止等待', 'Stop')}
          onClick={() => abort.current?.abort()}
        >
          <Square size={14} fill="currentColor" />
        </button>
      ) : (
        <button
          key="send"
          type="submit"
          className="submitQ"
          disabled={!draft.trim()}
          aria-label={t('发送问题', 'Send question')}
        >
          <ArrowUp size={21} />
        </button>
      )}
    </form>
  )
  const citedDocs = documents(r)
  const hasSources = !busy && !!(r?.evidence_items?.length || citedDocs.length)
  const tabs = mobile && view === 'chat' && (hasGraph || hasSources)
  function switchPanel(graph: boolean) {
    changeSheet([])
    toggle(graph)
  }
  const cited = new Set(r?.brief?.flatMap((b) => b.citations.map((c) => c.paper_id)))
  const turns = runs.length > 1 && (
    <select
      className="turns"
      aria-label={t('切换轮次', 'Conversation turn')}
      disabled={busy}
      value={index}
      onChange={(e) => display(runs[+e.target.value], +e.target.value)}
    >
      {runs.map((item, i) => (
        <option key={item.run_id} value={i}>
          {i === index ? i + 1 + ' / ' + runs.length : i + 1 + ' · ' + item.query}
        </option>
      ))}
    </select>
  )
  async function copy() {
    if (!r) return
    try {
      const refs = new Map<number, string>()
      r.evidence_items?.forEach((c, i) => {
        const n = r.paper_reference_numbers?.[c.paper_id] ?? i + 1
        if (!cited.size || cited.has(c.paper_id))
          refs.set(n, '[' + n + '] ' + [c.title, c.authors, c.year].filter(Boolean).join(' · '))
      })
      const text =
        !r.preset && r.brief?.length
          ? r.brief
              .map(
                (b) =>
                  b.text +
                  (b.inline_citations ?? b.citations).map((c) => ' [' + c.number + ']').join('') +
                  (b.document_refs || []).map((d) => ' [Ref ' + d.number + ']').join('') +
                  (b.rules || []).map((n) => ' [Std ' + n + ']').join(''),
              )
              .join(' ')
          : r.final_response
      await navigator.clipboard.writeText(
        [
          r.query,
          text,
          ...refs.values(),
          ...citedDocs.map(
            (d) => '[' + t('参', 'Ref ') + d.number + '] ' + [d.label, d.detail, d.url].join(' · '),
          ),
          ...Array.from(new Set(r.brief?.flatMap((b) => b.rules || []))).map(
            (n) =>
              '[' +
              t('规范', 'Std ') +
              n +
              '] ' +
              [r.regulations[n - 1]?.paper_title, r.regulations[n - 1]?.page_start].filter(Boolean).join(' · '),
          ),
        ].join('\n'),
      )
      say('已复制回答和参考来源')
    } catch {
      say('复制不可用，请手动选择文字')
    }
  }
  return (
    <div
      className={
        'studio ' +
        (home ? 'home ' : '') +
        (tabs ? 'withTabs ' : '') +
        (visible ? 'split ' : '') +
        (full && visible ? 'fullscreen ' : '') +
        (top ? 'drawerOpen ' : '')
      }
      style={{ '--ratio': ratio + '%' } as CSSProperties}
    >
      {menu && (
        <HistoryRail
          current={session}
          busy={busy}
          restore={restore}
          fresh={() => fresh()}
          reset={() => {
            fresh()
            write(draft)
          }}
          close={() => {
            if (!busy) epoch.current++
            showMenu(false)
          }}
        />
      )}
      <header className="mast">
        <button title={t('打开侧栏', 'Open sidebar')} aria-expanded={menu} onClick={() => showMenu(true)}>
          <Menu size={21} />
        </button>
        {!home && (
          <>
            <button
              className="miniBrand"
              aria-label={t('evia. 首页', 'evia. home')}
              disabled={busy}
              onClick={() => fresh()}
            >
              <Wordmark />
            </button>
            <button
              disabled={busy}
              title={pages ? t('返回精选问答', 'Back to cases') : t('新建对话')}
              onClick={() => fresh(project)}
            >
              {pages ? (
                <>
                  <LayoutGrid size={17} />
                  {!mobile && t('精选问答', 'Cases')}
                </>
              ) : (
                <SquarePen />
              )}
            </button>
          </>
        )}
        {project && view === 'chat' && (
          <button
            className="projectExit"
            disabled={busy}
            title={t('退出项目', 'Leave project')}
            onClick={() => fresh()}
          >
            <span>{project.name}</span>
            <X size={14} />
          </button>
        )}
        <div className="spacer" />
        <button
          aria-label={t('文献检索', 'Library')}
          title={t('文献检索', 'Library')}
          disabled={busy}
          onClick={() => {
            fresh()
            page('library')
          }}
        >
          <BookOpen size={18} />
        </button>
        <button
          aria-label={t('项目空间', 'Projects')}
          title={t('项目空间', 'Projects')}
          disabled={busy}
          onClick={() => {
            fresh()
            page('projects')
          }}
        >
          <Bookmark size={18} />
        </button>
        {hasGraph && !mobile && !visible && (
          <button
            className="graphButton"
            onClick={() => {
              toggle(true)
              setStack([])
            }}
          >
            <Network />
            {t('图谱', 'Graph')}
          </button>
        )}
        <button
          className="language"
          onClick={() => {
            rememberPosition()
            switchLanguage()
          }}
          lang={en ? 'zh-CN' : 'en'}
        >
          <Globe2 size={16} />
          {en ? '中文' : 'English'}
        </button>
      </header>
      {tabs && (
        <nav className="viewSwitch" aria-label={t('查看本轮内容', 'Conversation views')}>
          <button aria-pressed={!visible && !top} onClick={() => switchPanel(false)}>
            <MessageSquare size={16} />
            {t('回答', 'Answer')}
          </button>
          {hasGraph && (
            <button aria-pressed={visible && !top} onClick={() => switchPanel(true)}>
              <Network size={16} />
              {t('图谱', 'Graph')}
            </button>
          )}
          {hasSources && (
            <button
              aria-pressed={!!top}
              onClick={() => {
                if (top?.kind !== 'sources') open({ kind: 'sources' })
              }}
            >
              <BookOpen size={16} />
              {t('来源', 'Sources')}
            </button>
          )}
        </nav>
      )}
      {view === 'projects' ? (
        <Projects
          onSelect={(p) => {
            fresh(p)
            write(draft)
          }}
          onOpenItem={saved}
          activeProjectId={project?.id}
        />
      ) : view === 'library' ? (
        <EvidenceLibrary onSelect={(chunk) => open({ kind: 'passage', chunk })} />
      ) : welcome ? (
        <main className={pages ? 'start withGallery' : 'start'} inert={!!top}>
          <div className="landing">
            <h1>
              <Wordmark />
            </h1>
            <p lang="en">Evidence for spaces that heal.</p>
            {composer}
            <div className="edition">
              {pages
                ? t(
                    '自由输入仅检索 3 篇公开笔记 · 对话保存在当前标签页',
                    'Custom queries search only 3 notes · History stays in this tab',
                  )
                : t('自部署 · 本标签页保存对话', 'Self-hosted · History stays in this tab')}
            </div>
            {pages && en && 'LanguageModel' in globalThis && (
              <label className="device">
                <input
                  type="checkbox"
                  checked={device}
                  onChange={(e) => {
                    setDevice(e.target.checked)
                    sessionStorage.setItem('evia.device', e.target.checked ? 'on' : 'off')
                  }}
                />{' '}
                Try on-device AI if already installed
              </label>
            )}
            {pages ? (
              <PresetGallery onAsk={ask} position={galleryPosition.current} />
            ) : (
              <div className="examples">
                {examples.map(([Icon, zh, english]) => (
                  <button key={zh} onClick={() => ask(t(zh, english))}>
                    <Icon size={17} />
                    <span>{t(zh, english)}</span>
                    <ArrowUpRight size={15} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </main>
      ) : (
        <>
          <main className="research" inert={mobile && !!top}>
            <div className="scroll" ref={scroll} onScroll={rememberPosition} inert={!!top || (mobile && visible)}>
              <article className="turn">
                {turns}
                <h1>{busy ? query : r?.query}</h1>
                {project && (
                  <div className="caption">{Object.values(project.context).filter(Boolean).join(' · ')}</div>
                )}
                <div className={'byline ' + (busy ? 'working' : '')} aria-live="polite">
                  {busy
                    ? t(phase)
                    : r?.preset
                      ? t('本地完整版回放 · ', 'Recorded in Chinese · ') + t(kinds[kind])
                      : r?.mode === 'model'
                        ? t('AI 生成 · 请核对原文', 'AI draft · Verify against sources')
                        : r?.mode === 'device'
                          ? t('设备端 AI 草稿', 'On-device AI draft')
                          : r?.mode === 'search'
                            ? t('文献检索', 'Search')
                            : pages
                              ? t('实时检索 · 预写研究笔记', 'Live search · Prewritten notes')
                              : t('检索摘录 · 未生成', 'Retrieved excerpts · No generation')}
                </div>
                {!busy && r && (
                  <>
                    {!hasGraph &&
                      ['connection', 'database', 'authentication', 'timeout', 'not_configured'].includes(
                        r.graph_diagnostics?.status || '',
                      ) && (
                        <p className="caption" role="status">
                          {t(
                            '在线图谱暂不可用，本次未展示研究路径。',
                            'The live graph is unavailable. No paths are shown for this answer.',
                          )}
                        </p>
                      )}
                    <Answer
                      key={r.run_id}
                      r={r}
                      open={open}
                      selected={selected}
                      evidence={evidence}
                      activePath={active?.kind === 'path' ? active.id : undefined}
                      showPath={explore}
                      canSave={!!project}
                      save={save}
                    />
                    {!!r.external_records?.length && (
                      <details className="studyConditions">
                        <summary>
                          {t('外部文献题录', 'External records')} ({r.external_records.length})
                        </summary>
                        <p>
                          {t(
                            '题录和摘要中的测量线索仅供核查，不能据此认定干预效果。',
                            'Records and measurement details from abstracts do not establish intervention effects.',
                          )}
                        </p>
                        {r.external_records.map((x, i) => (
                          <p key={x.external_id || x.pmid}>
                            <a
                              target="_blank"
                              rel="noreferrer"
                              href={
                                x.provider === 'PubMed'
                                  ? 'https://pubmed.ncbi.nlm.nih.gov/' + encodeURIComponent(x.pmid || '') + '/'
                                  : x.provider === 'OpenAlex'
                                    ? 'https://openalex.org/' + encodeURIComponent(x.external_id || '')
                                    : 'https://europepmc.org/article/MED/' + encodeURIComponent(x.pmid || '')
                              }
                            >
                              {t('外部', 'External')} {i + 1} · {x.provider || 'Europe PMC'} · {x.title} (
                              {x.year || t('年份未知')})
                            </a>
                          </p>
                        ))}
                      </details>
                    )}
                    {r.uncertainties?.length && (r.brief?.length || kind === 'evidence_retrieval') ? (
                      <p className="contextNotice">{r.uncertainties.join(' ')}</p>
                    ) : null}
                    <details className="retrieval">
                      <summary>{t('检索详情', 'Retrieval details')}</summary>
                      {r.preset
                        ? [
                            r.evidence_items?.length + t(' 条来源', ' sources'),
                            net.paths.length + t(' 条路径', ' paths'),
                            (r.regulations?.length || 0) + t(' 条规范检索结果', ' standard hits'),
                          ].join(' · ')
                        : r.flags?.join(' · ')}
                      <p>{t('相关性不代表研究质量', 'Ranking does not assess research quality.')}</p>
                    </details>
                    <div className="actionBar">
                      {kind !== 'evidence_retrieval' && (!!r.evidence_items?.length || !!citedDocs.length) && (
                        <button onClick={() => open({ kind: 'sources' })}>
                          <BookOpen />
                          {citedDocs.length
                            ? t('引用来源 ', 'References ') + (cited.size + citedDocs.length)
                            : cited.size
                              ? t('引用文献 ', 'Cited studies ') + cited.size
                              : t('相关来源 ', 'Sources ') + (r.evidence_items?.length || 0)}
                        </button>
                      )}

                      {!!r.regulations?.length && (
                        <button onClick={() => open({ kind: 'regulations' })}>
                          <FileCheck2 />
                          {t('规范核查')}
                        </button>
                      )}
                      {project && (
                        <button onClick={() => save('run', r.run_id)}>
                          <Bookmark />
                          {t('收藏')}
                        </button>
                      )}
                      <button title={t('复制回答及出处', 'Copy answer with sources')} onClick={copy}>
                        <Copy />
                      </button>
                    </div>
                  </>
                )}
              </article>
            </div>
            {hasGraph && (
              <>
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={t('调整分栏', 'Resize panes')}
                  aria-valuenow={ratio}
                  aria-valuemin={35}
                  aria-valuemax={65}
                  tabIndex={0}
                  className="splitter"
                  onDoubleClick={() => setSplit(undefined)}
                  onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                  onPointerMove={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) adjust((e.clientX / innerWidth) * 100)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
                      adjust(ratio + (e.key === 'ArrowLeft' ? -2 : 2))
                    if (e.key === 'Home') setSplit(undefined)
                  }}
                />
                <GraphCanvas
                  key={raw?.run_id}
                  compact={mobile}
                  visible={visible && !(mobile && top)}
                  graph={net}
                  paths={net.paths}
                  busy={busy}
                  active={active}
                  pulse={pulse}
                  select={select}
                  open={open}
                  full={full}
                  expand={(v) => {
                    expand(v)
                    setStack([])
                  }}
                  close={() => {
                    toggle(false)
                    expand(false)
                  }}
                  linked={!!selected.length || cardLink || !!legacyLink}
                  back={() => {
                    expand(false)
                    if (mobile) toggle(false)
                    setStack([])
                    locate()
                  }}
                />
              </>
            )}
          </main>
          <div className="dock" ref={dock} inert={(mobile && visible) || (!!top && (!visible || mobile))}>
            {composer}
          </div>
        </>
      )}
      {top && (
        <Replay.Provider value={(view === 'chat' && r?.preset) || ''}>
          <Drawer
            onFollow={
              view === 'chat' && !busy && !r?.preset
                ? (question) => {
                    setStack([])
                    expand(false)
                    if (mobile) toggle(false)
                    write(question)
                    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }))
                  }
                : undefined
            }
            r={view === 'chat' ? r : null}
            stack={stack}
            setStack={changeSheet}
            canSave={!!r && !!project && view === 'chat'}
            save={save}
          />
        </Replay.Provider>
      )}
      {notice && (
        <button className="toast" role="status" onClick={() => say('')}>
          {t(notice)}
          <X size={14} />
        </button>
      )}
    </div>
  )
}
let root = import.meta.hot?.data.root as Root | undefined
if (!root) {
  root = createRoot(document.getElementById('root')!)
  if (import.meta.hot) import.meta.hot.data.root = root
}
root.render(<App />)
