import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'

export function App(): React.JSX.Element {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Titlebar />
      <TabBar />
      <div
        style={{
          flex: 1,
          display: 'flex',
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)'
        }}
      >
        Editor area
      </div>
      <StatusBar />
    </div>
  )
}
