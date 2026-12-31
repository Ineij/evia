import { useEffect, useState, useRef, useLayoutEffect } from 'react'
import {
  ArrowUpRight,
  AudioLines,
  BedDouble,
  BookOpen,
  Ear,
  Footprints,
  HeartPulse,
  Leaf,
  Moon,
  Network,
  Paintbrush,
  Palette,
  Sun,
  Thermometer,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { catalog, type Preset } from './archive'
import { useLanguage } from './i18n'
import './gallery.css'

const topics: Record<string, [LucideIcon, string, string]> = {
  privacy: [Ear, '护士站与床旁隐私', 'Privacy near the nurses’ station'],
  comfort: [Thermometer, '病房热舒适', 'Thermal comfort'],
  acoustic: [AudioLines, '骨科病房降噪', 'Orthopedic ward acoustics'],
  rehab: [Leaf, '卒中康复活动区', 'Stroke rehabilitation'],
  music: [HeartPulse, '心脏监护与音乐', 'Music in cardiac care'],
  fall: [Footprints, '老年患者夜间动线', 'Nighttime mobility'],
  daylight: [Sun, '西晒与窗景', 'Glare and window views'],
  family: [Users, '儿科家属陪护', 'Family stays in pediatrics'],
  newborn: [AudioLines, '新生儿监护声环境', 'Neonatal unit sound'],
  control: [Moon, '夜间环境干预', 'Nighttime interventions'],
  color: [Palette, '精神科病区用色', 'Color in psychiatric care'],
  evidence: [BookOpen, '音乐与疼痛', 'Music and pain'],
  mechanism: [Network, '噪声与康复路径', 'Noise and recovery'],
  compare: [BedDouble, '单人间与多人间', 'Single and shared rooms'],
  visual: [Paintbrush, '患儿视野与艺术品', 'Art in pediatric wards'],
}
const types: Record<string, [string, string]> = {
  design_strategy: ['设计策略', 'Design'],
  evidence_retrieval: ['证据检索', 'Retrieval'],
  relationship_exploration: ['机制探索', 'Pathways'],
  evidence_comparison: ['研究比较', 'Comparison'],
  knowledge_question: ['研究解读', 'Interpretation'],
}
export function PresetGallery({
  onAsk,
  position,
}: {
  onAsk: (q: string) => void
  position: { filter: number; scroll: number }
}) {
  const { t } = useLanguage()
  const [items, setItems] = useState<Preset[]>([]),
    [failed, fail] = useState(false),
    [filter, select] = useState(position.filter)
  const gallery = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const container = gallery.current?.closest('.start')
    if (container) container.scrollTop = position.scroll
  }, [items, position])
  useEffect(() => {
    catalog()
      .then((data) => setItems(data.cases))
      .catch(() => fail(true))
  }, [])
  const groups = [
    items,
    items.filter((x) => x.kind === 'design_strategy'),
    items.filter((x) => x.kind !== 'design_strategy'),
  ]
  if (failed)
    return (
      <button className="galleryRetry" onClick={() => location.reload()}>
        {t('题库暂时无法加载，点击重试', 'Could not load questions. Retry')}
      </button>
    )
  if (!items.length) return <p role="status">{t('正在读取题库…', 'Loading questions…')}</p>
  return (
    <section ref={gallery} className="gallery">
      <div className="galleryHead">
        <div>
          <h2>{t('精选问答', 'Explore cases')}</h2>
          <p>
            {t(
              '本地完整版真实结果 · 原始中文回放 · 非实时生成',
              'Recorded full-version results in Chinese · No live generation',
            )}
          </p>
        </div>
        <div className="galleryFilters" role="group" aria-label={t('筛选问题', 'Filter questions')}>
          {[t('全部', 'All'), t('设计策略', 'Design'), t('研究探索', 'Research')].map((label, i) => (
            <button key={i} aria-pressed={filter === i} onClick={() => select(i)}>
              {label} <span>{groups[i].length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="caseGrid">
        {groups[filter].map((item) => {
          const [Icon, zh, en] = topics[item.id]
          return (
            <button
              data-preset={item.id}
              key={item.id}
              onClick={() => {
                position.filter = filter
                position.scroll = gallery.current?.closest('.start')?.scrollTop || 0
                onAsk(item.query)
              }}
            >
              <span className="caseName">
                <Icon size={18} />
                {t(zh, en)}
                <ArrowUpRight size={16} />
              </span>
              <span lang="zh" className="caseQuestion">
                {item.query}
              </span>
              <span className="caseMeta">
                {t(...types[item.kind])}
                <span>
                  {item.sources} {t('来源', 'sources')} · {item.paths} {t('路径', 'paths')}
                  {item.rules ? ' · ' + item.rules + t(' 条规范检索结果', ' standard hits') : ''}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
