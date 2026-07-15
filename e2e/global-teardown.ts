import { rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import type { FullConfig } from '@playwright/test'

export default async function globalTeardown(config: FullConfig) {
  const databasePath = String(config.metadata.databasePath)
  const paths = ['', '-shm', '-wal'].map((suffix) => `${databasePath}${suffix}`)
  try {
    await Promise.all(paths.map((path) => rm(path, { force: true, maxRetries: 3, retryDelay: 100 })))
  } catch {
    const encoded = Buffer.from(JSON.stringify(paths), 'utf8').toString('base64')
    const script = `$p=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}'))|ConvertFrom-Json; for($i=0;$i -lt 100;$i++){try{$p|ForEach-Object{Remove-Item -LiteralPath $_ -Force -ErrorAction SilentlyContinue}; if(-not ($p|Where-Object{Test-Path -LiteralPath $_})){exit 0}}catch{}; Start-Sleep -Milliseconds 100}`
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { detached: true, stdio: 'ignore', windowsHide: true })
    child.unref()
  }
}
