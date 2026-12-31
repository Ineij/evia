import type { ReactNode } from 'react'
export function CitedAnswer({
  text,
  onCitation,
  linked,
}: {
  linked?: (number: number, position: number) => boolean
  text: string
  onCitation: (number: number, position: number) => void
}) {
  const parts: ReactNode[] = []
  let cursor = 0,
    position = 0
  for (const match of text.matchAll(/\[(\d+)\]/g)) {
    const start = match.index!,
      ordinal = position++
    parts.push(text.slice(cursor, start))
    parts.push(
      <button
        className="inlineCitation"
        data-match={linked?.(Number(match[1]), ordinal)}
        key={start}
        onClick={() => onCitation(Number(match[1]), ordinal)}
      >
        {match[0]}
      </button>,
    )
    cursor = start + match[0].length
  }
  parts.push(text.slice(cursor))
  return <div className="answer">{parts}</div>
}
