import { Sidebar } from './Sidebar'
import { Toolbar } from './Toolbar'
import { MapCanvas } from './MapCanvas'
import { BottomPanel } from './BottomPanel'

export function AppLayout() {
  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <aside className="flex w-72 flex-col border-r bg-background">
        <Sidebar />
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex h-12 items-center border-b bg-background px-3">
          <Toolbar />
        </header>
        <main className="relative flex-1">
          <MapCanvas />
        </main>
        <BottomPanel />
      </div>
    </div>
  )
}
