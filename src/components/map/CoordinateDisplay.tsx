import { useEffect } from 'react'
import { toLonLat } from 'ol/proj'
import { useMapStore } from '@/stores/mapStore'

export function CoordinateDisplay() {
  const { map, mouseCoordinate, setMouseCoordinate } = useMapStore()

  useEffect(() => {
    if (!map) return

    const key = map.on('pointermove', (e) => {
      const [lng, lat] = toLonLat(e.coordinate)
      setMouseCoordinate([lng, lat])
    })

    return () => {
      map.un('pointermove', key.listener)
    }
  }, [map, setMouseCoordinate])

  if (!mouseCoordinate) return null

  return (
    <div className="absolute bottom-0 left-0 z-10 bg-background/80 px-3 py-1 font-mono text-xs">
      Lng: {mouseCoordinate[0].toFixed(6)}, Lat: {mouseCoordinate[1].toFixed(6)}
    </div>
  )
}
