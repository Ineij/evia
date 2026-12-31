import { copyFileSync, constants, mkdirSync, existsSync, chmodSync } from 'node:fs'
if (!existsSync('.env')) {
  copyFileSync('.env.example', '.env', constants.COPYFILE_EXCL)
  chmodSync('.env', 0o600)
}
process.loadEnvFile('.env')
mkdirSync(process.env.DATA_DIR || 'data', { recursive: true, mode: 0o700 })
