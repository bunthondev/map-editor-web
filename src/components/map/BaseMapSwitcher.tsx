import { useMapStore } from '@/stores/mapStore'
import { Button } from '@/components/ui/button'
import { Map, Satellite } from 'lucide-react'

export function BaseMapSwitcher() {
  const { baseMapId, setBaseMap } = useMapStore()

  return (
    <div className="absolute bottom-8 right-4 z-10 flex gap-1 rounded-md bg-background p-1 shadow-md">
      <Button
        variant={baseMapId === 'osm' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setBaseMap('osm')}
        title="OpenStreetMap"
      >
        <Map className="h-4 w-4" />
      </Button>
      <Button
        variant={baseMapId === 'satellite' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setBaseMap('satellite')}
        title="Satellite"
      >
        <Satellite className="h-4 w-4" />
      </Button>
    </div>
  )
}
