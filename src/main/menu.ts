import { Menu, app, BrowserWindow, dialog } from 'electron'

export function createMenu(window: BrowserWindow): void {
  const isMac = process.platform === 'darwin'

  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const }
            ]
          }
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New File',
          accelerator: 'CmdOrCtrl+N',
          click: (): void => window.webContents.send('menu:new-file')
        },
        {
          label: 'Open File...',
          accelerator: 'CmdOrCtrl+O',
          click: async (): Promise<void> => {
            const result = await dialog.showOpenDialog(window, {
              properties: ['openFile'],
              filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }]
            })
            if (!result.canceled) {
              window.webContents.send('menu:open-file', result.filePaths[0])
            }
          }
        },
        {
          label: 'Open Folder...',
          click: async (): Promise<void> => {
            const result = await dialog.showOpenDialog(window, {
              properties: ['openDirectory']
            })
            if (!result.canceled) {
              window.webContents.send('menu:open-folder', result.filePaths[0])
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Save',
          accelerator: 'CmdOrCtrl+S',
          click: (): void => window.webContents.send('menu:save')
        },
        { type: 'separator' },
        {
          label: 'Export as PDF...',
          click: (): void => window.webContents.send('menu:export-pdf')
        },
        {
          label: 'Export as HTML...',
          click: (): void => window.webContents.send('menu:export-html')
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Toggle WYSIWYG/Source',
          accelerator: 'CmdOrCtrl+E',
          click: (): void => window.webContents.send('menu:toggle-mode')
        },
        {
          label: 'Toggle File Tree',
          accelerator: 'CmdOrCtrl+\\',
          click: (): void => window.webContents.send('menu:toggle-file-tree')
        },
        {
          label: 'Toggle Outline',
          accelerator: 'CmdOrCtrl+Shift+L',
          click: (): void => window.webContents.send('menu:toggle-outline')
        },
        { type: 'separator' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac
          ? [{ type: 'separator' as const }, { role: 'front' as const }]
          : [{ role: 'close' as const }])
      ]
    }
  ]

  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}
