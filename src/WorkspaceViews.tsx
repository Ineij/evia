import { api, pages } from './client'
import { useLanguage } from './i18n'
import { useEffect, useState, useRef } from 'react'
import { ArrowRight, BookOpen, FolderOpen, Search } from 'lucide-react'

export type Chunk = import('./engine').Source & {
  child_id?: string
  parent_id?: string
  clause_view?: { section_path: string[]; page?: number }
}
type Project = { id: string; name: string; context: Record<string, string>; created_at: string }

export function EvidenceLibrary({ onSelect }: { onSelect: (chunk: Chunk) => void }) {
  const { t, en } = useLanguage()
  const [query, setQuery] = useState(''),
    [searched, setSearched] = useState(''),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [chunks, setChunks] = useState<Chunk[]>([])
  async function search() {
    if (loading || !query.trim()) return
    setLoading(true)
    setError('')
    try {
      const response = await api('/api/evidence/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, limit: 10 }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error('检索失败')
      setChunks(data.chunks)
      setSearched(query)
    } catch (e) {
      setError('检索失败')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="libraryPage">
      <h1>{t('文献检索')}</h1>
      <p>
        {pages
          ? t(
              '在三篇公开笔记中查找噪声、采光或病房类型。',
              'Search three reading notes about noise, daylight and room occupancy.',
            )
          : t('在本地导入的文献与规范中检索。', 'Search papers and standards in your local library.')}
      </p>
      <form
        className="librarySearch"
        onSubmit={(e) => {
          e.preventDefault()
          search()
        }}
      >
        <Search size={19} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('输入关键词或研究问题…')}
          aria-label={t('文献检索')}
        />
        <button disabled={loading || !query.trim()}>{loading ? t('检索中…') : t('检索')}</button>
      </form>
      {error && <div className="error">{t(error)}</div>}
      {searched && (
        <div className="resultsLabel">
          {t('检索结果 “')}
          {searched}” · {chunks.length} {t('条原文')}
        </div>
      )}

      <div className="libraryResults">
        {chunks.map((chunk) => (
          <button key={chunk.vector_chunk_id} onClick={() => onSelect(chunk)}>
            <BookOpen size={18} />
            <div>
              <strong>{chunk.paper_title || t('文献标题未知')}</strong>
              <small>
                {chunk.paper_year || t('年份未知')} {t('· 页码')} {chunk.page_start || t('未知')}
              </small>
            </div>
            <ArrowRight size={17} />
          </button>
        ))}
      </div>
    </div>
  )
}

export type ProjectRecord = Project
export type ProjectItem = {
  id: string
  kind: string
  reference_id: string
  run_id?: string
  payload: Record<string, unknown>
  created_at: string
}
export function Projects({
  onSelect,
  onOpenItem,
  activeProjectId,
}: {
  onSelect: (project: Project) => void
  onOpenItem: (item: ProjectItem, project: Project) => void
  activeProjectId?: string
}) {
  const { t, en } = useLanguage()
  const [projects, setProjects] = useState<Project[]>([])
  const [selected, setSelected] = useState<Project | null>(null)
  const chosen = useRef('')
  const [items, setItems] = useState<ProjectItem[]>([])
  const [population, setPopulation] = useState(''),
    [goals, setGoals] = useState(''),
    [constraints, setConstraints] = useState('')
  const [name, setName] = useState(''),
    [space, setSpace] = useState('')
  const [error, setError] = useState(''),
    [saving, setSaving] = useState(false)
  async function load() {
    try {
      const response = await api('/api/projects')
      if (!response.ok) throw new Error('暂时无法读取项目')
      setProjects((await response.json()).projects)
    } catch (e) {
      setError('暂时无法读取项目')
    }
  }
  async function show(project: Project) {
    setSelected(project)
    chosen.current = project.id
    setItems([])
    setError('')
    try {
      const response = await api('/api/projects/' + encodeURIComponent(project.id) + '/items')
      if (!response.ok) throw new Error('暂时无法读取收藏')
      const data = await response.json()
      if (chosen.current === project.id) setItems(data.items)
    } catch (e) {
      setError('暂时无法读取收藏')
    }
  }
  useEffect(() => {
    load()
  }, [])
  async function create() {
    if (saving || !name.trim()) return
    setSaving(true)
    setError('')
    try {
      const response = await api('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, context: { space_type: space, population, goals, constraints } }),
      })
      if (!response.ok) throw new Error('创建项目失败')
      const created = await response.json()
      setName('')
      setSpace('')
      setGoals('')
      setPopulation('')
      setConstraints('')
      await load()
      await show({ ...created, created_at: new Date().toISOString() })
    } catch (e) {
      setError('创建项目失败')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="libraryPage">
      <h1>{t('项目空间')}</h1>
      <p>{t('填写病区、人群和限制，筛选适合本项目的研究，收藏方案与原文。')}</p>
      <form
        className="projectForm"
        onSubmit={(e) => {
          e.preventDefault()
          create()
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('项目名称')}
          aria-label={t('项目名称')}
        />
        <input
          value={space}
          onChange={(e) => setSpace(e.target.value)}
          placeholder={t('病区或空间类型')}
          aria-label={t('病区或空间类型')}
        />
        <input
          value={population}
          onChange={(e) => setPopulation(e.target.value)}
          placeholder={t('目标人群')}
          aria-label={t('目标人群')}
        />
        <input
          value={goals}
          onChange={(e) => setGoals(e.target.value)}
          placeholder={t('设计目标')}
          aria-label={t('设计目标')}
        />
        <input
          value={constraints}
          onChange={(e) => setConstraints(e.target.value)}
          placeholder={t('改造限制')}
          aria-label={t('改造限制')}
        />
        <button disabled={saving || !name.trim()}>{t('创建项目')}</button>
      </form>
      {error && <div className="error">{t(error)}</div>}
      <div className="resultsLabel">
        {t('我的项目 ·')} {projects.length}
      </div>
      <div className="projectList">
        {projects.length ? (
          projects.map((project) => (
            <button
              className={selected?.id === project.id ? 'selected' : ''}
              key={project.id}
              onClick={() => show(project)}
            >
              <FolderOpen size={20} />
              <span>
                <strong>
                  {project.name}
                  {activeProjectId === project.id ? t(' · 当前项目') : ''}
                </strong>
                <small>
                  {project.context.space_type || t('未指定病区')} · {project.created_at}
                </small>
              </span>
            </button>
          ))
        ) : (
          <div className="projectEmpty">{t('暂无项目。可先创建一个项目，记录本次设计的条件。')}</div>
        )}
      </div>
      {selected && (
        <section className="projectDetail">
          <div className="projectDetailHead">
            <div>
              <span className="eyebrow">{t('项目详情')}</span>
              <h2>{selected.name}</h2>
              <p>{Object.values(selected.context).filter(Boolean).join(' · ') || t('未指定条件')}</p>
            </div>
            <button onClick={() => onSelect(selected)}>{t('带入新对话 →')}</button>
          </div>
          <h3>{t('收藏的回答、研究与策略')}</h3>
          {items.length ? (
            <div className="savedItems">
              {items.map((item) => (
                <button key={item.id} onClick={() => onOpenItem(item, selected)}>
                  <strong>
                    {
                      { strategy: t('候选措施'), run: t('回答'), source: t('原文'), evidence: t('证据') }[
                        item.kind
                      ]
                    }
                  </strong>
                  <span>
                    {String(
                      item.payload.title || item.payload.paper_title || item.payload.query || item.reference_id,
                    )}
                  </span>
                  <small>{item.created_at}</small>
                </button>
              ))}
            </div>
          ) : (
            <p className="projectEmpty">{t('暂无收藏。在当前项目下提问后，可收藏回答和研究依据。')}</p>
          )}
        </section>
      )}
    </div>
  )
}
