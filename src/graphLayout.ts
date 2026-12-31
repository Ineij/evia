import type { GraphData, GraphEdge } from './GraphCanvas'

type Node = GraphData['nodes'][number]
export type Pt = { x: number; y: number }
export type Place = Pt & { w: number; h: number; col: number }
type Curve = [Pt, Pt, Pt]
export type Route = { start: Pt; curves: Curve[] }
const byY = (a: { y: number }, b: { y: number }) => a.y - b.y

// Keep the three stages stable as the user inspects nodes or changes paths.
// Adjacent-stage crossings take precedence over short same-stage arcs.
function orderColumns(graph: GraphData) {
  const columns = ['Design_Element', 'Process', 'Outcome']
    .map((k) => graph.nodes.filter((n) => n.label === k))
    .filter((c) => c.length)
  const index = new Map<string, number>()
  const col = new Map<string, number>()
  const neighbours = new Map(graph.nodes.map((n) => [n.id, [] as string[]]))
  const rank = (id: string) => index.get(id)!
  function update() {
    columns.forEach((nodes, c) =>
      nodes.forEach((n, i) => {
        index.set(n.id, (i + 0.5) / nodes.length)
        col.set(n.id, c)
      }),
    )
  }
  update()
  const edges = graph.edges.filter((e) => e.sources?.length && index.has(e.source) && index.has(e.target))
  for (const { source, target } of edges) {
    neighbours.get(source)!.push(target)
    neighbours.get(target)!.push(source)
  }
  for (let sweep = 0; sweep < 4; sweep++) {
    for (const nodes of sweep % 2 ? [...columns].reverse() : columns) {
      const score = new Map(
        nodes.map((n) => {
          const peers = neighbours.get(n.id)!
          return [n.id, (rank(n.id) + peers.reduce((v, k) => v + rank(k), 0)) / (peers.length + 1)]
        }),
      )
      nodes.sort((a, b) => score.get(a.id)! - score.get(b.id)!)
      update()
    }
  }
  const pairs = edges.flatMap((e, i) =>
    edges
      .slice(i + 1)
      .filter(
        (f) =>
          e.source !== f.source &&
          e.target !== f.target &&
          col.get(e.source) === col.get(f.source) &&
          col.get(e.target) === col.get(f.target) &&
          col.get(e.source) !== col.get(e.target),
      )
      .map((f) => [e, f]),
  )
  function cost() {
    let sum = 0
    for (const [e, f] of pairs) {
      if ((rank(e.source) - rank(f.source)) * (rank(e.target) - rank(f.target)) < 0) sum += 10
    }
    for (const e of edges)
      sum += Math.abs(rank(e.source) - rank(e.target)) * (col.get(e.source) === col.get(e.target) ? 2 : 1)
    return sum
  }
  let best = cost()
  for (let sweep = 0; sweep < 6; sweep++) {
    let improved = false
    for (const nodes of columns)
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1],
          b = nodes[i]
        index.set(a.id, (i + 0.5) / nodes.length)
        index.set(b.id, (i - 0.5) / nodes.length)
        const next = cost()
        if (next < best - 1e-6) {
          nodes[i - 1] = b
          nodes[i] = a
          best = next
          improved = true
        } else {
          index.set(a.id, (i - 0.5) / nodes.length)
          index.set(b.id, (i + 0.5) / nodes.length)
        }
      }
    if (!improved) break
  }
  return { columns, edges }
}

function sizeOf(text: string, font: number, limit: number, mobile: boolean) {
  const padding = mobile ? 22 : 36
  const available = Math.max(font, limit - padding)
  const measure = (s: string) =>
    Array.from(s).reduce(
      (sum, ch) =>
        sum + font * (/[il.,' ]/.test(ch) ? 0.32 : /[MWmw]/.test(ch) ? 0.92 : /[ -~]/.test(ch) ? 0.62 : 1),
      0,
    )
  let used = 0,
    lines = 1
  for (const word of text.match(/[a-zA-Z0-9]+|./gu) || []) {
    const size = measure(word)
    if (used && used + size > available) {
      lines++
      used = 0
    }
    used += size
    while (used > available) {
      lines++
      used -= available
    }
  }
  return {
    w: Math.min(limit, Math.max(mobile ? 62 : 92, Math.ceil(measure(text)) + padding)),
    h: lines * 16 + (mobile ? 10 : 14),
  }
}

// Order ports on each face by the position of the other endpoint. This
// separates the arrows at high-degree nodes without changing any edge IDs.
function routesFor(edges: GraphEdge[], positions: Map<string, Place>, lane: number, height: number) {
  const routes = new Map<string, Route>()
  const nodes = Array.from(positions.values())
  const middle = nodes.filter((n) => n.col === 1).sort(byY)
  const occupied = new Map<string, { id: string; y: number }[]>()
  const ends = edges.map((e) => {
    const a = positions.get(e.source)!,
      b = positions.get(e.target)!
    const same = a.col === b.col
    const side = same ? (a.col === 0 ? -1 : 1) : Math.sign(b.col - a.col)
    const from = e.source + '/' + side,
      to = e.target + '/' + (same ? side : -side)
    for (const [key, y] of [
      [from, b.y],
      [to, a.y],
    ] as const) {
      if (!occupied.has(key)) occupied.set(key, [])
      occupied.get(key)!.push({ id: e.id, y })
    }
    return { a, b, side, same, from, to, id: e.id }
  })
  for (const list of occupied.values()) list.sort(byY)
  function port(p: Place, key: string, id: string, side: number) {
    const list = occupied.get(key)!
    const step = Math.min(6, (p.h - 10) / Math.max(1, list.length - 1))
    return {
      x: p.x + (side * p.w) / 2,
      y: p.y + step * (list.findIndex((x) => x.id === id) - (list.length - 1) / 2),
    }
  }

  // Reserve horizontal clearances between, above and below process nodes.
  // Each skip edge uses its own band whenever space permits.
  const bands: number[] = []
  let top = 7
  for (const p of middle) {
    const bottom = p.y - p.h / 2 - 5
    const offset = ((bottom - top) % 7) / 2
    for (let y = bottom - offset; y >= top; y -= 7) bands.push(y)
    top = p.y + p.h / 2 + 5
  }
  for (let y = top; y <= height - 7; y += 7) bands.push(y)
  const free = new Set(bands)
  const skips = new Map<string, number>()
  for (const { a, b, id } of ends.filter((e) => Math.abs(e.a.col - e.b.col) > 1).sort((e, f) => e.b.y - f.b.y)) {
    const ideal = 0.35 * a.y + 0.65 * b.y
    const candidates = free.size ? [...free] : bands
    const y = candidates.length
      ? candidates.reduce((v, n) => (Math.abs(n - ideal) < Math.abs(v - ideal) ? n : v))
      : 7
    free.delete(y)
    skips.set(id, y)
  }
  for (const { a, b, side, same, from, to, id } of ends) {
    const start = port(a, from, id, side)
    const end = port(b, to, id, same ? side : -side)
    const x = start.x,
      y = start.y,
      u = end.x,
      v = end.y
    const curves: Curve[] = []
    if (same) {
      const space = (lane - a.w) / 2
      const reach = Math.min(space - 2, Math.max(10, Math.sqrt(Math.abs(v - y)) * Math.min(5.5, space / 8)))
      const rail = x + side * reach * 1.26
      curves.push([{ x: rail, y }, { x: rail, y: v }, end])
    } else if (skips.has(id)) {
      const band = skips.get(id)!
      const left = a.x + (side * lane) / 2,
        right = b.x - (side * lane) / 2
      const turn = side * Math.min(28, lane * 0.1)
      curves.push(
        [
          { x: left, y },
          { x: left, y: band },
          { x: left + turn, y: band },
        ],
        [
          { x: left + 2 * turn, y: band },
          { x: right - 2 * turn, y: band },
          { x: right - turn, y: band },
        ],
        [{ x: right, y: band }, { x: right, y: v }, end],
      )
    } else {
      const bend = (u - x) * 0.48
      curves.push([{ x: x + bend, y }, { x: u - bend, y: v }, end])
    }
    routes.set(id, { start, curves })
  }
  return routes
}

export function layout(
  graph: GraphData,
  width: number,
  wide: boolean,
  label: (node: Node) => string,
  minHeight = 0,
  compact = false,
) {
  const { columns, edges } = orderColumns(graph)
  const mobile = width < 480
  const lane = width / Math.max(1, columns.length)
  const limit = Math.min(wide ? 172 : 148, Math.floor(lane * (mobile ? 0.72 : 0.66)))
  const sizes = columns.map((col) =>
    col.map((n) => {
      const size = sizeOf(label(n), mobile ? (compact ? 12 : 11) : 13, limit, mobile)
      return compact ? { ...size, h: Math.max(34, size.h) } : size
    }),
  )
  const gap = columns.length === 3 ? 12 : 10,
    margin = 18
  const totals = sizes.map((col) => col.reduce((sum, n) => sum + n.h, 0))
  const height = Math.max(
    minHeight,
    wide ? 440 : 230,
    ...totals.map((t, i) => t + gap * (sizes[i].length - 1) + margin * 2),
  )
  const positions = new Map<string, Place>()
  columns.forEach((col, c) => {
    const space = height - 2 * margin - totals[c]
    const spacing = Math.min(wide ? 96 : 72, space / Math.max(1, col.length - 1))
    const w = Math.max(...sizes[c].map((n) => n.w))
    let y = margin + (space - spacing * (col.length - 1)) / 2
    col.forEach((n, i) => {
      const h = sizes[c][i].h
      positions.set(n.id, { x: lane * (c + 0.5), y: y + h / 2, w, h, col: c })
      y += h + spacing
    })
  })
  return { height, positions, routes: routesFor(edges, positions, lane, height) }
}

// The focused path still follows the original serpentine reading order.
export function focusedLayout(nodes: Node[], width: number, wide: boolean, label: (node: Node) => string) {
  const cols = Math.max(2, Math.min(Math.floor(width / 155), 4))
  const rows = Math.ceil(nodes.length / cols)
  const cell = width / Math.max(1, Math.min(cols, nodes.length))
  const sizes = nodes.map((n) =>
    sizeOf(label(n), width < 480 ? 11 : 13, Math.min(148, Math.floor(cell - 28)), width < 480),
  )
  const height = Math.max(wide ? 460 : 210, rows * Math.max(88, ...sizes.map((n) => n.h + 32)) + 32)
  const positions = new Map<string, Place>()
  nodes.forEach((n, i) => {
    const row = Math.floor(i / cols),
      col = row % 2 ? cols - 1 - (i % cols) : i % cols
    positions.set(n.id, { x: (col + 0.5) * cell, y: ((row + 0.5) * height) / rows, col, ...sizes[i] })
  })
  return { positions, height }
}

export function focusedRoute(a: Place, b: Place): Route {
  const vertical = a.col === b.col
  const dx = vertical ? 0 : Math.sign(b.x - a.x),
    dy = vertical ? Math.sign(b.y - a.y) : 0
  const start = { x: a.x + (dx * a.w) / 2, y: a.y + (dy * a.h) / 2 }
  const end = { x: b.x - (dx * b.w) / 2, y: b.y - (dy * b.h) / 2 }
  const mx = (start.x + end.x) / 2,
    my = (start.y + end.y) / 2
  return {
    start,
    curves: [
      [
        { x: vertical ? start.x : mx, y: vertical ? my : start.y },
        { x: vertical ? end.x : mx, y: vertical ? my : end.y },
        end,
      ],
    ],
  }
}

export function connector(ctx: CanvasRenderingContext2D, route: Route) {
  ctx.beginPath()
  ctx.moveTo(route.start.x, route.start.y)
  for (const [p, q, r] of route.curves) ctx.bezierCurveTo(p.x, p.y, q.x, q.y, r.x, r.y)
  ctx.stroke()
  const [, control, tip] = route.curves[route.curves.length - 1]
  ctx.save()
  ctx.translate(tip.x, tip.y)
  ctx.rotate(Math.atan2(tip.y - control.y, tip.x - control.x))
  const size = ctx.lineWidth > 1.2 ? 7 : 5.5
  ctx.beginPath()
  ctx.moveTo(-0.3, 0)
  ctx.lineTo(-size, -size * 0.46)
  ctx.lineTo(-size * 0.83, 0)
  ctx.lineTo(-size, size * 0.46)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
