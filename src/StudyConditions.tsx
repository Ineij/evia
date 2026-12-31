import { useLanguage } from './i18n'
import { field, studyTags } from './studyTags'

export type StudySpan = {
  scope: 'quote' | 'study_context' | 'partial_locator'
  text: string
  page: number
  unit: string
  start: number
  mentions: Record<string, string>
}
type Props = {
  spans?: StudySpan[]
  context?: unknown
  population?: unknown
  design?: unknown
  note?: string
  comparator?: string
  measurement?: string
  unknown?: string[]
}
export function StudyConditions({
  spans,
  context,
  population,
  design,
  note,
  comparator,
  measurement,
  unknown,
}: Props) {
  const { t, en } = useLanguage()
  const rows = studyTags(context, population, design)
  const extra = [
    [t('对照条件'), field(comparator)],
    [t('测量方式'), field(measurement)],
  ]
  const hasDetails = rows.some((r) => r.raw) || extra.some(([, value]) => value) || note || spans?.length
  return (
    <section className="studyProfile" aria-label={t('研究人群与适用条件')}>
      <h3>{t('研究人群与适用条件')}</h3>
      <dl>
        {rows.map((row) => (
          <div key={t(row.label)}>
            <dt>{t(row.label)}</dt>
            <dd>
              {row.tags.map((tag) => (
                <span className={tag === '未知' || tag === '待核对' ? 'uncertain' : ''} key={tag}>
                  {t(tag)}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      {!!unknown?.length && (
        <div className="studyFit">
          {t('项目匹配待核 ·')} {unknown.map((x) => t(x === '部门' ? '科室' : x)).join(en ? ', ' : '、')}
        </div>
      )}
      {hasDetails && (
        <details>
          <summary>{note ? t('原始字段与研究解读') : t('查看原始字段')}</summary>
          {rows.map(
            ({ label, raw }) =>
              raw && (
                <p key={label}>
                  <b>{t(label)}</b>
                  {raw}
                </p>
              ),
          )}
          {extra.map(
            ([label, raw]) =>
              raw && (
                <p key={label}>
                  <b>{t(label)}</b>
                  {raw}
                </p>
              ),
          )}
          {spans
            ?.filter((s) => Object.keys(s.mentions).length > 0)
            .map((s) => (
              <p key={s.unit + s.start + s.scope}>
                <b>
                  {s.scope === 'quote'
                    ? t('引句内原文', 'Quoted passage')
                    : t('同篇背景，适用性待核', 'Study context, applicability unconfirmed')}
                  {' · PDF ' + s.page}
                </b>
                {s.text}
              </p>
            ))}
          {note && (
            <p>
              <b>{t('研究解读')}</b>
              {note}
            </p>
          )}
        </details>
      )}
    </section>
  )
}
