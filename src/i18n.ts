import { createContext, useContext } from 'react'
import type { Result } from './Review'
import labels from './labels.en.json'

export type Locale = 'zh' | 'en'
export const Language = createContext<Locale>('zh')
export function preference(): Locale {
  try {
    const lang = localStorage.getItem('evia.locale')
    return lang === 'zh' || (!lang && import.meta.env.MODE === 'pages') ? 'zh' : 'en'
  } catch {
    return 'zh'
  }
}
export function useLanguage() {
  const en = useContext(Language) === 'en'
  const t = (zh: string, english?: string) => (en ? (english ?? (labels as Record<string, string>)[zh] ?? zh) : zh)
  return { en, t }
}

export function useDisplay(r: Result | null) {
  const { en, t } = useLanguage()
  if (!r || r.preset || r.mode === 'model' || r.mode === 'device') return { display: r, pending: false }
  const local = (id: string, original: string) => {
    const note = r.chunks.find((x) => x.kind === 'note' && x.paper_id === id)
    return note ? (en ? note.text : note.zh || note.text) : original
  }
  return {
    pending: false,
    display: {
      ...r,
      brief: r.brief?.map((b) => ({ ...b, text: local(b.citations[0]?.paper_id, b.text) })),
      evidence_items: r.evidence_items?.map((item) => ({
        ...item,
        original_text: local(item.paper_id, item.original_text),
      })),
      final_response:
        r.mode === 'search' ? t('检索结果', 'Sources found') + ' · ' + r.chunks.length : r.final_response,
    },
  }
}
