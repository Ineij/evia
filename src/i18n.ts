import { createContext, useContext, useEffect, useState } from 'react'
import type { Result } from './Review'
import labels from './labels.en.json'

export type Locale = 'zh' | 'en'
export const Language = createContext<Locale>('zh')
export function preference(): Locale {
  try {
    return localStorage.getItem('evia.locale') === 'zh' ? 'zh' : 'en'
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
  return { display: r, pending: false, failed: false, retry: () => {} }
}
