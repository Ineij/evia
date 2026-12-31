# Recorded questions · 精选问答

[Open the gallery](https://ineij.github.io/evia/) · [中文说明](../README.zh-CN.md#在线体验)

These cases preserve the Chinese answers returned by the full research application. To pick questions, we checked source-backed links, varied the rooms, patient groups and outcomes, ran 25 independent questions and selected 15. The selection favors traceable results and practical design questions. It is a curated demonstration, with no human-rated accuracy benchmark.

| Question | Focus | Paths | Standards hits |
| --- | --- | ---: | ---: |
| [护士站靠近病房入口，交谈声容易传到床边。如何控制噪声，同时保留护理观察和患者隐私？请结合规范提出改造建议。](https://ineij.github.io/evia/?case=privacy) | Privacy at the nurses’ station | 14 | 5 |
| [普通病房靠窗一侧夏季西晒，靠走廊一侧患者觉得冷。如何结合遮阳、送风和温度分区改善热舒适？请给出详细的方案比选与图纸核查要点。](https://ineij.github.io/evia/?case=comfort) | Thermal comfort | 14 | 5 |
| [骨科病房的夜间推车声和走廊谈话影响患者睡眠，如何选择地面、门和吸声顶棚的改造措施？请结合规范。](https://ineij.github.io/evia/?case=acoustic) | Orthopedic ward acoustics | 14 | 5 |
| [卒中康复病区要改造患者活动区，如何安排靠窗座位、自然景观与活动空间，兼顾患者交流、家属陪伴和护理观察？请结合研究和案例提出详细建议。](https://ineij.github.io/evia/?case=rehab) | Stroke rehabilitation | 13 | 5 |
| [心脏监护病房想用音乐缓解患者焦虑，床旁聆听区如何设计，怎样避免干扰邻床？](https://ineij.github.io/evia/?case=music) | Cardiac care and music | 13 | 5 |
| [老年患者夜间从病床去卫生间容易跌倒，床边和通往卫生间的照明如何设计？请结合研究与规范说明。](https://ineij.github.io/evia/?case=fall) | Nighttime mobility | 14 | 3 |
| [住院病房朝西，下午直射光刺眼，拉上窗帘又挡住了窗景。如何设计遮阳和自然采光，兼顾患者舒适与室外视野？](https://ineij.github.io/evia/?case=daylight) | Glare and views | 14 | 5 |
| [儿科双人病房要安排家属陪护过夜，如何布置床旁空间和照明，兼顾陪护、护理操作和邻床休息？](https://ineij.github.io/evia/?case=family) | Family stays in pediatrics | 13 | 3 |
| [新生儿重症监护病房的设备报警声和护理操作声频繁，如何优化声环境，减少早产儿受到的噪声刺激？](https://ineij.github.io/evia/?case=newborn) | Neonatal care | 14 | 5 |
| [如何通过护理单元环境设计改善患者夜间睡眠？请结合干预研究和规范，比较降噪与照明控制的改造优先级，并说明如何验证。](https://ineij.github.io/evia/?case=control) | Nighttime interventions | 14 | 5 |
| [精神科病区希望营造平静感，病房和公共活动区的色彩如何设计？请说明研究依据和适用边界。](https://ineij.github.io/evia/?case=color) | Psychiatric ward colors | 14 | 6 |
| [只查找住院患者的音乐干预与疼痛相关的研究证据和原文。](https://ineij.github.io/evia/?case=evidence) | Evidence retrieval | 14 | 0 |
| [请探索病房噪声与患者康复之间的多跳路径，逐跳列出证据，区分同一证据重构与跨研究假设。](https://ineij.github.io/evia/?case=mechanism) | Mechanism exploration | 14 | 0 |
| [单人病房与多人病房在患者隐私、孤独感和社会交往方面的研究结论有什么差异？](https://ineij.github.io/evia/?case=compare) | Study comparison | 14 | 0 |
| [儿童住院病区如何把色彩、艺术品和自然景观融入病床视野与家属陪伴区，减少患儿紧张？请结合研究和案例，详细说明平面与墙面设计的取舍。](https://ineij.github.io/evia/?case=visual) | Research interpretation | 14 | 0 |

## Reading a case

Each question has 20 ranked cards. Across the gallery, 276 cards refer to Evidence units and 24 to supplemental source text. The reader groups repeated studies. A path can cite additional evidence outside the ranked list. Each hop retains its own provenance. Of 207 paths, 31 are direct links, 18 are reconstructed from relations in one unit and 158 combine units as hypotheses. These counts include repeats across questions.

Follow **Evidence → Design Criteria → Design Strategy** where both passages are available. Three design questions contain five candidate interventions with paired source anchors. Other responses retain their original limitations. The 52 standards search results include background and partial matches. Only three inline references point to numbered standards results. Review the original edition and its applicability independently.

## Release boundary

The original response text, paragraph structure, citations, evidence cards, directed paths and standards records are preserved. The reader includes the authorized surrounding passages and selected scan images. Contact emails in surrounding text are masked with equal-length placeholders. Only the public reading material is included. Full PDFs, underlying indexes, administrative provenance, run history and unpublished manuscripts stay outside this repository. See the [rights and data boundary](../SECURITY.md).

## Verification and maintenance

Run `npm ci`, `npm test`, `npm run pages` and `npx vite preview --outDir site --base /evia/`. Open a question, follow a citation and select a graph path. Try the same URL on a narrow screen. Native and Compose builds remain independent of these captures.

- `showcase/index.json` lists the cases, SHA-256 digests and source bundles. A question loads its case file on selection. Additional evidence is fetched on demand.
- `scripts/archive.mjs` checks the release manifest and source bundle digests. `scripts/pack.mjs` copies only referenced assets. `showcase.test.mjs` checks source identities, citations, paired passages and path support.
- For a new recording, preserve the original payload and offsets in private staging, review rights and privacy, then refresh the public subset, hashes, topic metadata, tests and documentation together. Never use the free-text note search to fill a missing response.
