import { ElectronAPI } from '@electron-toolkit/preload'

export interface MarkAPI {
  readFile: (filePath: string) => Promise<string>
  writeFile: (filePath: string, content: string) => Promise<void>
  readDir: (dirPath: string) => Promise<FileNode[]>
  showOpenDialog: (options: OpenDialogOptions) => Promise<string | null>
  showOpenFolderDialog: () => Promise<string | null>
  onFileChanged: (callback: (filePath: string) => void) => () => void
  getRecentFiles: () => Promise<string[]>
  addRecentFile: (filePath: string) => Promise<void>
  getPlatform: () => string
  exportPDF: () => Promise<void>
  getSystemTheme: () => Promise<'light' | 'dark'>
  onThemeChanged: (callback: (theme: 'light' | 'dark') => void) => () => void
}

export interface FileNode {
  name: string
  path: string
  isDirectory: boolean
  children?: FileNode[]
}

export interface OpenDialogOptions {
  filters?: { name: string; extensions: string[] }[]
  defaultPath?: string
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: MarkAPI
  }
}
