export function App() {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: '38px', background: '#181818', ...({ WebkitAppRegion: 'drag' } as React.CSSProperties) }} />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>
        Mark
      </div>
    </div>
  )
}
