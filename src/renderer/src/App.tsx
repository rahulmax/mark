import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'
import { EditorPanel } from './components/Editor'
import { FileTree } from './components/FileTree'
import { Outline } from './components/Outline'

export function App(): React.JSX.Element {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Titlebar />
      <TabBar />
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <FileTree />
        <EditorPanel />
        <Outline />
      </div>
      <StatusBar />
    </div>
  )
}
