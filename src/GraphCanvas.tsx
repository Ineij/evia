export type GraphSource = {
  evidence_id: string
  paper_id: string
  title?: string
  authors?: string
  year?: string
  quote?: string
  population?: string
  research_context?: string
}
export type GraphEdge = {
  id: string
  source: string
  target: string
  type: string
  path_type: string
  evidence_ids: string[]
  paper_ids: string[]
  sources: GraphSource[]
  supported_path_ids: string[]
}
export type KnowledgePath = {
  id: string
  featured?: boolean
  explanation?: string
  path_type: string
  hop_count: number
  full_path_evidence_ids?: string[]
  ordered_node_ids: string[]
  ordered_edge_ids: string[]
  evidence_ids_by_hop: string[][]
  paper_ids_by_hop: string[][]
  unique_paper_count: number
  evidence_count: number
  limitations: string
}
export type GraphData = { nodes: { id: string; label: string; name: string }[]; edges: GraphEdge[] }
type Node = GraphData['nodes'][number]
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Maximize2, Minimize2, Plus, Minus, Scan, PanelRightClose, X, ArrowUpRight, Route } from 'lucide-react'
import { layout, type Route as Curve } from './graphLayout'
import { links, type Selection } from './linking'
import { useLanguage } from './i18n'
import type { Sheet } from './Review'

import additional from './concepts.zh.json'

const names: Record<string, string> = { ...additional }
export const label = (n?: { name: string }, en = false) => (n ? (en ? n.name : names[n.name] || n.name) : '')
export function pathName(p: KnowledgePath, en = false) {
  if (p.path_type === 'single_hop_direct') return en ? 'Direct link' : '直接研究关联'
  if (p.path_type === 'multi_hop_native') return en ? 'Reconstructed within one evidence unit' : '同一证据单元重构'
  const across =
    p.paper_ids_by_hop?.length &&
    !p.paper_ids_by_hop[0].some((id) => p.paper_ids_by_hop.every((ids) => ids.includes(id)))
  return across
    ? en
      ? 'Cross-study hypothesis'
      : '跨文献假设 · 待验证'
    : en
      ? 'Cross-evidence hypothesis'
      : '跨证据假设 · 待验证'
}
export const relation = (edge: GraphEdge, en: boolean) =>
  edge.type === 'INFLUENCES'
    ? en
      ? 'Reported influence'
      : '研究报告的影响关系'
    : en
      ? 'Reported comparison or association'
      : '研究中的比较或关联'
const curve = (r: Curve) =>
  'M' + r.start.x + ',' + r.start.y + r.curves.map((c) => 'C' + c.map((p) => p.x + ',' + p.y).join(' ')).join('')
type Props = {
  compact: boolean
  visible: boolean
  graph: GraphData
  paths: KnowledgePath[]
  busy: boolean
  active?: Selection
  pulse?: Selection
  select: (s?: Selection) => void
  open: (s: Sheet) => void
  full: boolean
  expand: (value: boolean) => void
  close: () => void
  linked: boolean
  back: () => void
}

export function GraphCanvas({
  compact,
  visible,
  graph,
  paths,
  busy,
  active,
  pulse,
  select,
  open,
  full,
  expand,
  close,
  linked,
  back,
}: Props) {
  const { en, t } = useLanguage()
  const host = useRef<HTMLDivElement>(null)
  const [[w, h], size] = useState([600, 550])
  const [zoom, scale] = useState(1),
    [hover, inspect] = useState<Selection>(),
    [menu, list] = useState(false)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | undefined>(undefined)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => {
      if (e.contentRect.width && e.contentRect.height)
        size([Math.floor(e.contentRect.width), Math.floor(e.contentRect.height)])
    })
    ro.observe(host.current!)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (!visible) list(false)
    if (!menu || !visible) return
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        e.stopImmediatePropagation()
        list(false)
      }
    }
    window.addEventListener('keydown', dismiss, true)
    return () => window.removeEventListener('keydown', dismiss, true)
  }, [menu, visible])
  const name = (id: string) =>
    label(
      graph.nodes.find((n) => n.id === id),
      en,
    )
  const width = Math.max(compact ? 330 : 360, Math.min(1120, w - 12))
  const plan = useMemo(
    () => layout(graph, width, full, (n) => label(n, en), Math.max(240, h - 16), compact),
    [graph, width, full, en, h, compact],
  )
  const fit = Math.min(1, w / width, h / plan.height)
  const base = Math.min(w / width, compact ? 1 : Math.max(0.75, fit))
  const factor = zoom * base
  const minZoom = Math.min(fit / base, 0.45)
  // Keep native one-finger scrolling. Two fingers scale the graph around
  // their midpoint, without resizing the surrounding answer or toolbar.
  useLayoutEffect(() => {
    if (!compact || !visible) return
    const el = host.current!
    const bounds = el.querySelector<HTMLElement>('.mapBounds')!
    let pinch: { distance: number; width: number; x: number; y: number } | undefined
    let frame = 0
    const gesture = (event: TouchEvent) => {
      if (event.touches.length !== 2) {
        pinch = undefined
        return
      }
      if (event.cancelable) event.preventDefault()
      const [a, b] = Array.from(event.touches)
      const distance = Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
      const x = (a.clientX + b.clientX) / 2
      const y = (a.clientY + b.clientY) / 2
      if (!pinch) {
        const rect = bounds.getBoundingClientRect()
        pinch = { distance, width: rect.width, x: (x - rect.left) / rect.width, y: (y - rect.top) / rect.height }
        return
      }
      const anchor = pinch
      const next = ((anchor.width / (width * base)) * distance) / anchor.distance
      scale(Math.min(2.6, Math.max(minZoom, next)))
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const rect = bounds.getBoundingClientRect()
        el.scrollBy(rect.left + anchor.x * rect.width - x, rect.top + anchor.y * rect.height - y)
      })
    }
    const events = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const
    events.forEach((type) => el.addEventListener(type, gesture, { passive: false }))
    return () => {
      cancelAnimationFrame(frame)
      events.forEach((type) => el.removeEventListener(type, gesture))
    }
  }, [compact, visible, width, base, minZoom])
  const { path, nodes, edges, edgeIds, related } = links(graph, paths, active)
  const preview = links(graph, paths, hover || pulse)
  const choices = active && active.kind !== 'path' && related.length ? related : paths
  const sheet: Sheet | undefined = path
    ? { kind: 'path', path }
    : active?.kind === 'edge' && edges.length
      ? { kind: 'edge', edge: edges[0] }
      : active?.kind === 'node' && nodes.has(active.id) && graph.nodes.some((n) => n.id === active.id)
        ? { kind: 'node', node: graph.nodes.find((n) => n.id === active.id)! }
        : active?.kind === 'paper'
          ? { kind: 'paper', id: active.id }
          : undefined
  const hypothesis = path?.path_type === 'multi_hop_synthesized'
  const selectItem = (s?: Selection) => {
    list(false)
    inspect(undefined)
    select(s)
  }
  const describe = (edge: GraphEdge) => name(edge.source) + ' → ' + name(edge.target) + ' · ' + relation(edge, en)
  function magnify(next: number) {
    const el = host.current!
    const x = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      y = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight
    scale(Math.min(2.6, Math.max(minZoom, next)))
    requestAnimationFrame(() => {
      el.scrollLeft = x * el.scrollWidth - el.clientWidth / 2
      el.scrollTop = y * el.scrollHeight - el.clientHeight / 2
    })
  }
  // Bring a selected off-screen anchor into view without recentering on a language switch.
  useLayoutEffect(() => {
    if (!active || !visible) return
    const el = host.current!
    const targets = active.kind === 'node' ? [active.id] : [...nodes]
    const pts = targets.map((id) => plan.positions.get(id)).filter(Boolean)
    if (!pts.length) return
    const ys = pts.map((p) => p!.y * factor),
      xs = pts.map((p) => p!.x * factor)
    for (const [values, dimension, position] of [
      [ys, 'clientHeight', 'scrollTop'],
      [xs, 'clientWidth', 'scrollLeft'],
    ] as const) {
      const a = Math.min(...values),
        b = Math.max(...values)
      if (a - 24 < el[position] || b + 24 > el[position] + el[dimension])
        el[position] = (a + b - el[dimension]) / 2
    }
  }, [active?.kind, active?.id, visible, w])
  const zoomTools = (
    <div className="zoomTools">
      <button title={t('缩小', 'Zoom out')} onClick={() => magnify(zoom / 1.2)}>
        <Minus />
      </button>
      <button title={t('适应画布', 'Fit to view')} onClick={() => magnify(fit / base)}>
        <Scan />
      </button>
      <button title={t('放大', 'Zoom in')} onClick={() => magnify(zoom * 1.2)}>
        <Plus />
      </button>
    </div>
  )
  return (
    <section className={'mapView' + (full ? ' wide' : '')} aria-label={t('知识图谱', 'Knowledge graph')}>
      <div className="mapBar">
        {!compact && <strong>{t('知识图谱', 'Knowledge graph')}</strong>}
        {!!choices.length && (
          <button className="paths" aria-expanded={menu} onClick={() => list(!menu)}>
            <Route size={15} />
            {t('路径', 'Paths')} · {choices.length}
          </button>
        )}
        {compact ? (
          zoomTools
        ) : (
          <>
            <button
              title={full ? t('还原', 'Restore') : t('全屏', 'Full screen')}
              onClick={() => {
                list(false)
                expand(!full)
              }}
            >
              {full ? <Minimize2 /> : <Maximize2 />}
            </button>
            <button
              title={t('收起图谱', 'Hide graph')}
              onClick={() => {
                list(false)
                close()
              }}
            >
              <PanelRightClose />
            </button>
          </>
        )}
      </div>
      {menu && (
        <div className="pathMenu">
          {choices.map((p) => (
            <button
              key={p.id}
              aria-pressed={p.id === path?.id}
              onClick={() => selectItem({ kind: 'path', id: p.id })}
            >
              <small data-hypothesis={p.path_type === 'multi_hop_synthesized'}>{pathName(p, en)}</small>
              {p.ordered_node_ids.map(name).join(' → ')}
            </button>
          ))}
        </div>
      )}
      <div
        className="mapViewport"
        ref={host}
        onPointerDown={(e) => {
          list(false)
          if (e.pointerType === 'touch' || e.button !== 0 || (e.target as Element).closest('button,[role=button]'))
            return
          const el = e.currentTarget
          el.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop }
        }}
        onPointerUp={(e) => {
          const start = drag.current
          if (start && Math.hypot(start.x - e.clientX, start.y - e.clientY) < 4) selectItem()
          if (e.pointerType === 'touch' && !(e.target as Element).closest('button,[role=button]')) selectItem()
          drag.current = undefined
        }}
        onPointerMove={(e) => {
          const start = drag.current
          if (start) {
            e.currentTarget.scrollLeft = start.left + start.x - e.clientX
            e.currentTarget.scrollTop = start.top + start.y - e.clientY
          }
        }}
        onLostPointerCapture={() => (drag.current = undefined)}
      >
        <div className="mapBounds" style={{ width: width * factor, height: plan.height * factor }}>
          <div className="mapStage" style={{ width, height: plan.height, transform: 'scale(' + factor + ')' }}>
            <svg width={width} height={plan.height} aria-label={t('研究关联', 'Research links')}>
              <defs>
                {['base', 'hot', 'hyp'].map((key) => (
                  <marker
                    key={key}
                    id={key}
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    markerUnits="userSpaceOnUse"
                    orient="auto"
                  >
                    <path d="M0 0L10 5L0 10L2 5Z" fill={'var(--' + key + ')'} />
                  </marker>
                ))}
              </defs>
              {graph.edges.map((e, i) => {
                const route = plan.routes.get(e.id)
                if (!route) return null
                const hot = edgeIds.has(e.id),
                  lit = preview.edgeIds.has(e.id)
                const key = hot && hypothesis ? 'hyp' : hot || lit ? 'hot' : 'base'
                const d = curve(route),
                  a = { kind: 'edge' as const, id: e.id }
                return (
                  <g
                    key={e.id}
                    role="button"
                    tabIndex={busy ? -1 : 0}
                    aria-label={describe(e)}
                    aria-pressed={hot}
                    data-edge={e.id}
                    onMouseEnter={() => inspect(a)}
                    onMouseLeave={() => inspect(undefined)}
                    onFocus={() => inspect(a)}
                    onBlur={() => inspect(undefined)}
                    onClick={() => selectItem(a)}
                    onKeyDown={(ev) => {
                      if (['Enter', ' '].includes(ev.key)) {
                        ev.preventDefault()
                        selectItem(a)
                      }
                    }}
                  >
                    <title>{describe(e)}</title>
                    <path
                      d={d}
                      className={
                        'wire ' + key + (key === 'base' && (nodes.size || hover || pulse) ? ' muted' : '')
                      }
                      style={{ animationDelay: Math.min(600, i * 38) + 'ms' }}
                      markerEnd={'url(#' + key + ')'}
                    />
                    <path className="hit" d={d} />
                  </g>
                )
              })}
            </svg>
            {graph.nodes.map((node, i) => {
              const p = plan.positions.get(node.id)!
              const a = { kind: 'node' as const, id: node.id }
              const lit = nodes.has(node.id) || preview.nodes.has(node.id)
              return (
                <button
                  key={node.id}
                  data-node={node.id}
                  data-kind={node.label}
                  title={label(node, en)}
                  aria-pressed={active?.kind === 'node' && active.id === node.id}
                  className={'gNode ' + (lit ? 'lit' : nodes.size || hover || pulse ? 'muted' : '')}
                  onMouseEnter={() => inspect(a)}
                  onMouseLeave={() => inspect(undefined)}
                  onFocus={() => inspect(a)}
                  onBlur={() => inspect(undefined)}
                  style={{
                    left: p.x,
                    top: p.y,
                    width: p.w,
                    height: p.h,
                    animationDelay: Math.min(480, i * 36) + 'ms',
                  }}
                  onClick={() => selectItem(a)}
                >
                  {label(node, en)}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      {active && (
        <div className="selection" data-hypothesis={hypothesis}>
          <div>
            <strong>
              {path
                ? pathName(path, en)
                : active.kind === 'node'
                  ? name(active.id)
                  : active.kind === 'edge' && edges.length
                    ? relation(edges[0], en)
                    : edges.length
                      ? t('引用关联', 'Cited links')
                      : t('此来源未关联图中关系', 'No graph link for this source')}
            </strong>
            {path && <span>{path.ordered_node_ids.map(name).join(' → ')}</span>}
            {active.kind === 'edge' && edges[0] && (
              <span>
                {name(edges[0].source)} → {name(edges[0].target)}
              </span>
            )}
            {!busy && linked && (
              <button className="link" onClick={back}>
                {hypothesis ? t('相关分段证据', 'Related evidence') : t('对应论述', 'View in answer')}
              </button>
            )}
            {!busy && sheet && (
              <button className="link" onClick={() => open(sheet)}>
                {t('研究来源', 'Sources')} <ArrowUpRight size={14} />
              </button>
            )}
          </div>
          <button title={t('清除选择', 'Clear selection')} onClick={() => selectItem()}>
            <X size={16} />
          </button>
        </div>
      )}
      <div className="mapLegend">
        <span data-kind="Design_Element">{t('设计要素', 'Design')}</span>
        <span data-kind="Process">{t('过程', 'Process')}</span>
        <span data-kind="Outcome">{t('结果', 'Outcome')}</span>
        {!compact && zoomTools}
      </div>
    </section>
  )
}
