import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { watch } from 'node:fs'
import { BrowserWindow } from 'electron'

const CONFIG_DIR = join(homedir(), '.mark')
const CONFIG_PATH = join(CONFIG_DIR, 'config.json')

interface Config {
  recentFiles: string[]
}

async function ensureConfigDir(): Promise<void> {
  await mkdir(CONFIG_DIR, { recursive: true })
}

async function readConfig(): Promise<Config> {
  try {
    const raw = await readFile(CONFIG_PATH, 'utf-8')
    return JSON.parse(raw)
  } catch {
    return { recentFiles: [] }
  }
}

async function writeConfig(config: Config): Promise<void> {
  await ensureConfigDir()
  await writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8')
}

export async function getRecentFiles(): Promise<string[]> {
  const config = await readConfig()
  return config.recentFiles
}

export async function addRecentFile(filePath: string): Promise<void> {
  const config = await readConfig()
  config.recentFiles = [filePath, ...config.recentFiles.filter((f) => f !== filePath)].slice(0, 20)
  await writeConfig(config)
}

const watchers = new Map<string, ReturnType<typeof watch>>()

export function watchFile(filePath: string, window: BrowserWindow): void {
  if (watchers.has(filePath)) return

  const watcher = watch(filePath, (eventType) => {
    if (eventType === 'change') {
      window.webContents.send('file:changed', filePath)
    }
  })

  watchers.set(filePath, watcher)
}

export function unwatchFile(filePath: string): void {
  const watcher = watchers.get(filePath)
  if (watcher) {
    watcher.close()
    watchers.delete(filePath)
  }
}
