// A tiny text-layer fixture made at test time. Contains no research findings.
import { writeFileSync } from 'node:fs'
const content = 'BT /F1 12 Tf 30 140 Td (Ward daylight walkthrough) Tj ET\n'
const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream',
]
let pdf = '%PDF-1.4\n'
const index = objects.map((obj, i) => {
  const start = String(pdf.length).padStart(10, '0')
  pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  return start + ' 00000 n \n'
})
const xref = pdf.length
pdf +=
  'xref\n0 6\n0000000000 65535 f \n' +
  index.join('') +
  'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' +
  xref +
  '\n%%EOF\n'
writeFileSync(process.argv[2], pdf, { flag: 'wx' })
