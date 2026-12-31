import test from 'node:test'
import assert from 'node:assert/strict'
import { studyTags } from './src/studyTags.ts'

const labels = (...fields) => studyTags(...fields).map((row) => row.tags)
test('short labels preserve original metadata', () => {
  const row = studyTags(
    'orthopedic ward',
    'postoperative patients after hip arthroplasty',
    'quasi-experimental study (retrospective controlled study)',
  )
  assert.deepEqual(
    row.map((r) => r.tags),
    [['骨科病房'], ['术后患者', '髋关节置换'], ['准实验研究', '回顾性研究']],
  )
  assert.equal(row[1].raw, 'postoperative patients after hip arthroplasty')
})
test('distinguish missing metadata from an unclassified term', () => {
  assert.deepEqual(labels('Unknown', null, 'n/a'), [['未知'], ['未知'], ['未知']])
  assert.deepEqual(labels('NICU', 'NICU nurses', 'unspecified approach'), [
    ['新生儿重症监护'],
    ['护理人员'],
    ['待核对'],
  ])
})
test('do not infer a population from the ward or an informant', () => {
  assert.deepEqual(labels('ICU', 'ICU nurses', 'systematic review and meta-analysis'), [
    ['重症监护病房'],
    ['护理人员'],
    ['系统综述', '荟萃分析'],
  ])
  assert.deepEqual(labels('PICU', 'parents of children', 'randomized controlled trial'), [
    ['儿童重症监护'],
    ['家属'],
    ['随机对照试验'],
  ])
  assert.deepEqual(labels('内科病房', '患者家属', '非随机对照研究'), [['内科病房'], ['家属'], ['非随机研究']])
})
test('do not promote a review to a trial', () => {
  assert.deepEqual(labels('adult ICU', null, 'systematic review of randomized controlled trials'), [
    ['重症监护病房'],
    ['未知'],
    ['系统综述'],
  ])
  assert.deepEqual(labels('medical-surgical ward', 'patients and staff', 'non-randomized controlled study'), [
    ['内外科病区'],
    ['患者', '工作人员'],
    ['非随机研究'],
  ])
})
