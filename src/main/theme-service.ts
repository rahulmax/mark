import { nativeTheme, ipcMain, BrowserWindow } from 'electron'

export function registerThemeHandlers(): void {
  ipcMain.handle('theme:getSystem', (): string => {
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
  })

  nativeTheme.on('updated', () => {
    const windows = BrowserWindow.getAllWindows()
    const theme = nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
    windows.forEach((w) => w.webContents.send('theme:changed', theme))
  })
}
