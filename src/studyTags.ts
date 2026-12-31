// Match each field independently. A ward name cannot establish the participants.
type Rules = [RegExp, string][]
const wards: Rules = [
  [/waiting room|候诊/i, '候诊区'],
  [/clinical procedures|临床操作/i, '临床操作'],
  [/respiratory and critical care|呼吸重症/i, '呼吸与重症医学科'],
  [/oncolog|肿瘤科/i, '肿瘤科'],
  [/postoperative|术后/i, '术后'],
  [/childbirth|labor and birth|分娩/i, '分娩场景'],
  [/康复空间/i, '康复空间'],
  [/\bmedical units?\b/i, '内科病区'],
  [/(?<!medical.)\bsurgical units?\b/i, '外科病区'],
  [/\bnicu(s)?\b|neonatal intensive|新生儿重症/i, '新生儿重症监护'],
  [/\bpicu(s)?\b|p(a)?ediatric intensive|儿童重症/i, '儿童重症监护'],
  [/\bccu\b|coronary care|冠心病监护/i, '冠心病监护'],
  [/orthop(a)?edic|骨科/i, '骨科病房'],
  [/cardiology|心内科/i, '心内科病房'],
  [/cardiothoracic|胸心外科/i, '心胸外科'],
  [/neurosurg|神经外科/i, '神经外科'],
  [/neuroscience step.down|神经降阶/i, '神经过渡病房'],
  [/psychiatr|mental health|affective disorder|精神科/i, '精神科病房'],
  [/medical.surgical|内外科/i, '内外科病区'],
  [/internal medicine|medical wards?|内科病房/i, '内科病房'],
  [/(?<!medical.)(?<!neuro)surgical wards?|(?<!内)外科病房/i, '外科病房'],
  [/general wards?|普通病房/i, '普通病房'],
  [/rehabilitation|康复病房/i, '康复病区'],
  [/palliative|\beol\b|临终/i, '安宁疗护'],
  [/p(a)?ediatric|儿科/i, '儿科'],
  [/long.term care|长期照护/i, '长期照护'],
  [/isolation|隔离病房/i, '隔离病房'],
  [/single.(bed|room|occupancy)|单人/i, '单人间'],
  [/multi.bed|shared room|多人间/i, '多人间'],
  [/outpatient|门诊/i, '门诊'],
  [/simulation|模拟/i, '模拟场景'],
  [/laboratory|实验室/i, '实验室'],
]
const people: Rules = [
  [/healthcare professional|医务人员/i, '医务人员'],
  [/college student|大学生/i, '大学生'],
  [/residents at home|居家居民/i, '居家居民'],
  [/neonat|newborn|新生儿/i, '新生儿'],
  [/\binfants?\b|婴儿/i, '婴儿'],
  [/p(a)?ediatric|children|\bchild\b|儿童|患儿/i, '儿童'],
  [/adolescen|青少年/i, '青少年'],
  [/older (adult|patient|people)|elderly|老年/i, '老年人'],
  [/post.?operat|post.?surg|术后/i, '术后患者'],
  [/hip arthroplast|髋关节置换/i, '髋关节置换'],
  [/\btbi\b|traumatic brain injury|颅脑损伤/i, '颅脑损伤'],
  [/stroke|卒中/i, '脑卒中'],
  [/major depress|重度抑郁/i, '重度抑郁症'],
  [/affective disorder|情感障碍/i, '情感障碍'],
  [/dementia|痴呆/i, '痴呆患者'],
  [/psychiatric (in)?patient|精神科患者/i, '精神科患者'],
  [/\bicu patients?\b|patients? in (the )?icu|critically ill patients?|重症患者/i, '重症患者'],
  [/healthy volunteer|健康志愿者/i, '健康志愿者'],
  [/birthing women|产妇/i, '产妇'],
  [/nurses?|nursing staff|护士/i, '护理人员'],
  [/physicians?|doctors?|医生/i, '医生'],
  [/staff|healthcare workers|providers|工作人员|医护/i, '工作人员'],
  [/famil(y|ies)|parents?|relatives?|家属|父母/i, '家属'],
  [/caregivers?|照护者/i, '照护者'],
]
const methods: Rules = [
  [/phenomenolog|现象学/i, '现象学研究'],
  [/opinion (article|paper)|观点文章/i, '观点文章'],
  [/systematic (literature )?review|系统综述/i, '系统综述'],
  [/meta.analysis|荟萃分析/i, '荟萃分析'],
  [/scoping review|范围综述/i, '范围综述'],
  [/narrative review|叙述性综述/i, '叙述性综述'],
  [/integrative review|整合综述/i, '整合综述'],
  [/expert consensus|专家共识/i, '专家共识'],
  [/quasi.experimental|准实验/i, '准实验研究'],
  [/non.?random|非随机/i, '非随机研究'],
  [/before.{0,15}after|pre.?post|前后对照/i, '前后对照'],
  [/cross.section|横断面/i, '横断面研究'],
  [/retrospective|回顾性/i, '回顾性研究'],
  [/prospective|前瞻性/i, '前瞻性研究'],
  [/cohort|队列/i, '队列研究'],
  [/case.control|病例对照/i, '病例对照研究'],
  [/mixed.methods?|混合方法/i, '混合方法研究'],
  [/qualitative|质性/i, '质性研究'],
  [/observational|观察性/i, '观察性研究'],
  [/descriptive|描述性/i, '描述性研究'],
  [/case stud|个案研究/i, '个案研究'],
  [/case report|病例报告/i, '病例报告'],
  [/naturalistic comparison/i, '自然情境比较'],
  [/pilot|预试验/i, '初步研究'],
  [/conceptual framework|概念框架/i, '概念框架'],
  [/practice report|实践报告/i, '实践报告'],
  [/survey|调查/i, '调查研究'],
  [/interview|访谈/i, '访谈研究'],
]
const match = (text: string, rules: Rules) =>
  rules.filter(([pattern]) => pattern.test(text)).map(([, label]) => label)
export const field = (s: unknown) =>
  typeof s === 'string' && !/^(unknown|none|null|n\/?a|未报告|未知|not (reported|specified)|无|-)$/i.test(s.trim())
    ? s.trim()
    : ''
export function studyTags(context: unknown, population: unknown, design: unknown) {
  const c = field(context),
    p = field(population),
    d = field(design)
  const proxy =
    /^(?:famil(?:y|ies)|parents?|relatives?|caregivers?|nurses?) (?:members? )?of |(?:患者|患儿)(?:的)?(?:家属|父母|照护者)/i.test(
      p,
    )
  const subject = proxy ? p.split(/ of /i)[0].replace(/^.*?(家属|父母|照护者)/, '$1') : p
  const scene = match(c, wards),
    group = match(subject, people),
    method = match(d, methods)
  if (scene.includes('门诊')) {
    for (let i = 0; i < scene.length; i++) scene[i] = scene[i].replace(/病房$/, '')
  }
  if (!scene.some((x) => x.includes('重症')) && /\bicus?\b|intensive care|重症监护/i.test(c))
    scene.unshift('重症监护病房')
  if (!scene.length)
    scene.push(
      ...match(c, [
        [/ward|inpatient|病房|病区/i, '住院病区'],
        [/hospital|医院/i, '医院'],
        [/healthcare|医疗场所/i, '医疗场所'],
      ]),
    )
  if (!proxy && !group.includes('老年人') && /\badults?\b|成人|成年/i.test(p)) group.unshift('成人')
  if (!proxy && !group.some((x) => x.includes('患者'))) {
    if (/inpatients?|hospitali[sz]ed|住院患者/i.test(p)) group.unshift('住院患者')
    else if (
      /\bpatients?\b|患者|病人/i.test(p) &&
      !/(?:of patients|patients['’]|患者的)(?:\s|家属|照护者)/i.test(p)
    )
      group.unshift('患者')
  }
  if (!method.includes('非随机研究') && !method.includes('准实验研究') && !/review|综述|meta.analysis/i.test(d)) {
    if (/randomi[sz]ed.{0,24}control|\brct\b|随机对照/i.test(d)) method.unshift('随机对照试验')
    else if (/randomi[sz]ed|随机试验/i.test(d)) method.unshift('随机试验')
  }
  if (!method.length)
    method.push(
      ...match(d, [
        [/literature review|文献综述/i, '文献综述'],
        [/review|综述/i, '综述'],
        [/intervention|干预研究/i, '干预研究'],
        [/experimental|experiment|实验研究/i, '实验研究'],
      ]).slice(0, 1),
    )
  const valuesByField = [c, p, d]
  return [scene, group, method].map((values, index) => ({
    label: ['研究场景', '研究对象', '研究方法'][index],
    raw: valuesByField[index],
    tags: values.length ? [...new Set(values)].slice(0, 3) : [valuesByField[index] ? '待核对' : '未知'],
  }))
}
