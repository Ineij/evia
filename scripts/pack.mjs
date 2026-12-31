import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { archive } from './archive.mjs'
const { files } = archive()
for (const name of files) {
  const dest = 'site/showcase/' + name
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync('showcase/' + name, dest)
}
console.log('Published assets in local Pages build', files.size)
