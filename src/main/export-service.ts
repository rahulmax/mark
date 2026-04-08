import { BrowserWindow, dialog } from 'electron'
import { writeFile } from 'node:fs/promises'

export async function exportPDF(window: BrowserWindow): Promise<void> {
  const result = await dialog.showSaveDialog(window, {
    defaultPath: 'document.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  })

  if (result.canceled || !result.filePath) return

  const data = await window.webContents.printToPDF({
    pageSize: 'A4',
    printBackground: true,
    margins: { top: 0.75, bottom: 0.75, left: 0.75, right: 0.75 }
  })

  await writeFile(result.filePath, data)
}
