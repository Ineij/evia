import { api, pages } from './client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Ellipsis, PenLine, Search, SquarePen, Trash2, X } from 'lucide-react'
import { useLanguage } from './i18n'

type Recent = { session_id: string; title?: string; last_query: string }
type Action = { kind: 'clear' } | { kind: 'rename' | 'remove'; item: Recent }
type Props = {
  current?: string
  busy: boolean
  close: () => void
  fresh: () => void
  restore: (id: string) => Promise<void>
  reset: () => void
}

function useModal() {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return ref
}

export function HistoryRail({ current, busy, close, fresh, restore, reset }: Props) {
  const { t } = useLanguage()
  const rail = useModal()
  const [recent, list] = useState<Recent[]>()
  const [search, filter] = useState('')
  const [options, show] = useState<string>()
  const [action, edit] = useState<Action>()
  const [error, report] = useState('')
  const [opening, wait] = useState(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    report('')
    const ctrl = new AbortController()
    api('/api/sessions?all_history=true', { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw Error()
        list((await res.json()).sessions)
      })
      .catch(() => {
        if (!ctrl.signal.aborted) report('无法读取历史记录')
      })
    return () => ctrl.abort()
  }, [busy])
  const locked = busy || opening
  const matches = recent?.filter((item) =>
    [item.title, item.last_query].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  )
  function applied(id?: string, title?: string) {
    edit(undefined)
    show(undefined)
    if (title) list(recent?.map((item) => (item.session_id === id ? { ...item, title } : item)))
    else {
      list(id ? recent?.filter((item) => item.session_id !== id) : [])
      if (!id) filter('')
      if (current && (!id || current === id)) reset()
    }
  }
  return (
    <dialog
      className="rail"
      aria-label={t('历史对话', 'Conversation history')}
      ref={rail}
      onCancel={(e) => {
        e.preventDefault()
        options ? show(undefined) : close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && e.clientX > e.currentTarget.getBoundingClientRect().right) close()
      }}
      onTouchStart={(e) => {
        start.current =
          e.touches.length === 1 && !action && !(e.target as Element).closest('input')
            ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
            : null
      }}
      onTouchEnd={(e) => {
        const touch = e.changedTouches[0]
        if (!start.current || action) return
        const dx = start.current.x - touch.clientX
        if (dx > 65 && dx > 2 * Math.abs(touch.clientY - start.current.y)) close()
        start.current = null
      }}
    >
      <div className="railHead">
        <button disabled={locked} onClick={fresh}>
          <SquarePen />
          {t('新建对话')}
        </button>
        <button aria-label={t('收起侧栏', 'Close sidebar')} onClick={close}>
          <X />
        </button>
      </div>
      <label className="searchLine">
        <Search size={16} />
        <input
          type="search"
          aria-label={t('搜索历史对话')}
          placeholder={t('搜索历史对话')}
          value={search}
          onChange={(e) => {
            filter(e.target.value)
            show(undefined)
            if (recent) report('')
          }}
        />
      </label>
      <div className="pastRows">
        {error && (
          <p className="emptyHistory" role="alert">
            {t(error)}
          </p>
        )}
        {matches?.map((item) => {
          const id = item.session_id
          const title = item.title || item.last_query
          return (
            <div key={id} className={id === current ? 'current' : ''}>
              <button
                disabled={locked}
                title={title}
                aria-current={id === current}
                onClick={async () => {
                  wait(true)
                  report('')
                  try {
                    await restore(id)
                  } catch {
                    report('无法加载会话，请重试。')
                  } finally {
                    wait(false)
                  }
                }}
              >
                {title}
              </button>
              <button
                className="more"
                disabled={locked}
                aria-expanded={options === id}
                aria-label={t('管理对话', 'Manage conversation') + ' · ' + title}
                onClick={() => show(options === id ? undefined : id)}
              >
                <Ellipsis />
              </button>
              {options === id && (
                <div className="rowActions">
                  <button disabled={locked} onClick={() => edit({ kind: 'rename', item })}>
                    <PenLine size={15} />
                    {t('重命名')}
                  </button>
                  <button disabled={locked} onClick={() => edit({ kind: 'remove', item })}>
                    <Trash2 size={15} />
                    {t('删除对话')}
                  </button>
                </div>
              )}
            </div>
          )
        })}
        {!error && matches?.length === 0 && (
          <p className="emptyHistory">
            {recent?.length
              ? t('暂无匹配的对话', 'No conversations found')
              : t('暂无历史对话', 'No conversations yet')}
          </p>
        )}
      </div>
      {!!recent?.length && (
        <button className="clearHistory" disabled={locked} onClick={() => edit({ kind: 'clear' })}>
          <Trash2 size={16} />
          {t('清空全部历史记录', 'Clear all conversations')}
        </button>
      )}
      {action && <HistoryDialog action={action} close={() => edit(undefined)} applied={applied} />}
    </dialog>
  )
}

function HistoryDialog({
  action,
  close,
  applied,
}: {
  action: Action
  close: () => void
  applied: (id?: string, title?: string) => void
}) {
  const { t } = useLanguage()
  const modal = useModal()
  const clear = action.kind === 'clear'
  const rename = action.kind === 'rename'
  const [title, change] = useState(clear ? '' : action.item.title || action.item.last_query)
  const [pending, wait] = useState(false)
  const [failed, fail] = useState(false)
  async function submit() {
    if (pending || (rename && !title.trim())) return
    wait(true)
    const id = clear ? undefined : action.item.session_id
    const res = await api('/api/sessions' + (id ? '/' + encodeURIComponent(id) : ''), {
      method: rename ? 'PATCH' : 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(clear ? { confirm: 'clear-history' } : rename ? { title: title.trim() } : undefined),
    }).catch(() => null)
    wait(false)
    if (!res?.ok) return fail(true)
    applied(id, rename ? title.trim() : undefined)
  }
  return (
    <dialog
      ref={modal}
      className="historyDialog"
      aria-labelledby="historyTitle"
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!pending) close()
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <h2 id="historyTitle">
          {rename
            ? t('修改对话标题')
            : clear
              ? t('清空全部历史记录？', 'Clear all conversations?')
              : t('删除这条对话？', 'Delete this conversation?')}
        </h2>
        {rename ? (
          <input
            aria-label={t('修改对话标题')}
            maxLength={100}
            value={title}
            onChange={(e) => change(e.target.value)}
          />
        ) : (
          <>
            {!clear && <p className="historyTitle">{title}</p>}
            <p>
              {clear
                ? t(
                    '将永久删除所有对话及其关联的项目收藏，包括未显示的对话。此操作无法撤销。',
                    'All conversations, including hidden results, and their saved project items will be permanently deleted. This cannot be undone.',
                  )
                : t(
                    '这条对话及其关联的项目收藏将永久删除，无法恢复。',
                    'This conversation and its saved project items will be permanently deleted.',
                  )}
            </p>
          </>
        )}
        {failed && <p role="alert">{t('未能更新对话')}</p>}
        <div>
          <button type="button" disabled={pending} onClick={close}>
            {t('取消', 'Cancel')}
          </button>
          <button
            type="submit"
            className={rename ? 'saveTitle' : 'danger'}
            disabled={pending || (rename && !title.trim())}
          >
            {rename ? t('保存', 'Save') : clear ? t('确认清空', 'Clear all') : t('删除', 'Delete')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
