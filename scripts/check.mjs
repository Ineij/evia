import { execFileSync } from 'node:child_process'
const git = (...args) => execFileSync('git', args, { maxBuffer: 8 * 1024 * 1024 })
const files = git('ls-files', '-z').toString().split('\0').filter(Boolean)
for (const f of files) {
  if (
    /(^|\/)(data|output|node_modules|\.env[^/]*|\.models|\.audit)(\/|$)|\.(sqlite\d*|db|pdf|docx?|csv|xlsx?|npy|jsonl|pem|key|pkl|zip|log)$/i.test(
      f,
    ) &&
    f !== '.env.example'
  )
    throw Error('Sensitive file type')
  const buf = git('show', ':' + f)
  if (buf.length > 1024 * 1024) throw Error('Review large file')
  if (buf.includes(0)) {
    const allowed =
      /^docs\/(reader|workspace|home)\.png$/.test(f) || /^showcase\/scans\/[a-f0-9]{64}(-crop)?\.png$/.test(f)
    if (!allowed || buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw Error('Review binary')
  }
  const s = buf.toString()
  if (
    /\/(?:Users|home)\/[\w.-]+\/|gh[pousr]_[a-zA-Z0-9]{24,}|github_pat_[a-zA-Z0-9_]{30,}|sk-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(
      s,
    )
  )
    throw Error('Review possible secret in ' + f)
  if (f === '.env.example' && /^(?:\w+_)?(?:TOKEN|PASSWORD|API_KEY|USERNAME)=.+$/m.test(s))
    throw Error('Credential in example')
}
console.log('Checked', files.length, 'tracked files')
