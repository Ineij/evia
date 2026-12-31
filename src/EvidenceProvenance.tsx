import { useContext } from 'react'
import { Replay, evidence } from './archive'
import { useLanguage } from './i18n'
import { PassageReader, type Reading } from './SourcePanel'
import { useState } from 'react'

export type LocationSummary = {
  quote_count: number
  pdf_located: number
  vector_located: number
  pages: number[]
  status: string
}
type Unit = {
  page?: number
  block_index?: number
  paragraph_id?: string
  vector_chunk_id?: string
  page_start?: number
  page_end?: number
  char_start: number
  char_end: number
  source_text: string
}
type Hit = { status: string; locations: Unit[][]; truncated?: boolean }
export type Provenance = {
  evidence_id: string
  paper_id: string
  summary: LocationSummary
  quotes: { quote_id: string; quote: string; pdf: Hit; vector: Hit }[]
}
function UnitView({ span, eid, unit, quote }: { span: Unit; eid: string; unit: string; quote: string }) {
  const { t, en } = useLanguage()
  const preset = useContext(Replay)
  const [units, setUnits] = useState<Reading[]>([])
  const [text, setText] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  async function read() {
    if (text) {
      setText('')
      return
    }
    setBusy(true)
    setError('')
    try {
      const source = (await evidence(preset, eid)).extra[unit]
      if (
        Array.from(source.text as string)
          .slice(span.char_start, span.char_end)
          .join('') !== span.source_text
      )
        throw Error()
      setUnits(source.reading_units)
      setText(source.text)
    } catch {
      setError('当前原文无法核验，请勿使用这处定位。')
    } finally {
      setBusy(false)
    }
  }
  const chars = Array.from(text)
  const start = chars.slice(0, span.char_start).join('').length
  const focus = { start, end: start + span.source_text.length }
  const page = span.page || span.page_start
  return (
    <div className="originUnit">
      <button className="textAction" disabled={busy} onClick={read}>
        {busy ? t('正在读取…') : text ? t('收起原文') : page ? t('查看第 ') + page + t(' 页') : t('查看原文')}
      </button>
      {error && <p role="alert">{t(error)}</p>}
      {text && (
        <PassageReader
          text={text}
          units={units}
          spans={quote.includes(span.source_text) ? [focus] : []}
          focus={focus}
        />
      )}
    </div>
  )
}

export function EvidenceProvenance({ data }: { data: Provenance }) {
  const { t, en } = useLanguage()
  const { quotes, evidence_id } = data
  const entries = quotes.flatMap((q, i) => {
    const kind = (['pdf', 'vector'] as const).find(
      (k) =>
        ['literal', 'layout', 'multiple_units'].includes(q[k].status) &&
        q[k].locations.length === 1 &&
        !q[k].truncated,
    )
    if (!kind) return []
    return [
      <details key={q.quote_id} open={quotes.length === 1}>
        <summary>
          {t('引文')} {i + 1}
        </summary>
        {q[kind].locations[0].map((span, k) => (
          <UnitView key={k} quote={q.quote} span={span} eid={evidence_id} unit={[i + 1, kind, k].join('/')} />
        ))}
      </details>,
    ]
  })
  if (!entries.length) return null
  return (
    <details className="panelbody originDetails" key={evidence_id}>
      <summary>{t('逐条查阅引文')}</summary>
      {entries}
    </details>
  )
}
