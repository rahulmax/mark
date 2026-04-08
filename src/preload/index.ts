import { contextBridge, ipcRenderer } from 'electron'
import type { MarkAPI } from './index.d'

const api: MarkAPI = {
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke('file:write', filePath, content),
  readDir: (dirPath) => ipcRenderer.invoke('file:readDir', dirPath),
  showOpenDialog: (options) => ipcRenderer.invoke('dialog:openFile', options),
  showOpenFolderDialog: () => ipcRenderer.invoke('dialog:openFolder'),
  onFileChanged: (callback): (() => void) => {
    const handler = (_event: unknown, filePath: string): void => callback(filePath)
    ipcRenderer.on('file:changed', handler)
    return () => ipcRenderer.removeListener('file:changed', handler)
  },
  getRecentFiles: () => ipcRenderer.invoke('recent:get'),
  addRecentFile: (filePath) => ipcRenderer.invoke('recent:add', filePath),
  getPlatform: () => process.platform,
  exportPDF: () => ipcRenderer.invoke('export:pdf'),
  getSystemTheme: () => ipcRenderer.invoke('theme:getSystem'),
  onThemeChanged: (callback): (() => void) => {
    const handler = (_event: unknown, theme: 'light' | 'dark'): void => callback(theme)
    ipcRenderer.on('theme:changed', handler)
    return () => ipcRenderer.removeListener('theme:changed', handler)
  }
}

contextBridge.exposeInMainWorld('api', api)
