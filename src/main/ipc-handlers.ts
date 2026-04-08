import { ipcMain, dialog, BrowserWindow } from 'electron'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { FileNode } from '../preload/index.d'
import { getRecentFiles, addRecentFile } from './file-service'
import { exportPDF } from './export-service'

export function registerIpcHandlers(): void {
  ipcMain.handle('file:read', async (_event, filePath: string) => {
    return readFile(filePath, 'utf-8')
  })

  ipcMain.handle('file:write', async (_event, filePath: string, content: string) => {
    await writeFile(filePath, content, 'utf-8')
  })

  ipcMain.handle('file:readDir', async (_event, dirPath: string): Promise<FileNode[]> => {
    const entries = await readdir(dirPath, { withFileTypes: true })
    const nodes: FileNode[] = []
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      nodes.push({
        name: entry.name,
        path: join(dirPath, entry.name),
        isDirectory: entry.isDirectory()
      })
    }
    return nodes.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
      return a.name.localeCompare(b.name)
    })
  })

  ipcMain.handle('dialog:openFile', async (_event, options) => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: options?.filters ?? [{ name: 'Markdown', extensions: ['md', 'markdown'] }]
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle('dialog:openFolder', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory']
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle('recent:get', async () => {
    return getRecentFiles()
  })

  ipcMain.handle('recent:add', async (_event, filePath: string) => {
    await addRecentFile(filePath)
  })

  ipcMain.handle('export:pdf', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (window) await exportPDF(window)
  })
}
