import { useEffect, useRef } from 'react'
import OlMap from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import OSM from 'ol/source/OSM'
import XYZ from 'ol/source/XYZ'
import { fromLonLat } from 'ol/proj'
import { defaults as defaultControls } from 'ol/control'
import { useMapStore } from '@/stores/mapStore'
import type { BaseMapId } from '@/stores/mapStore'
import 'ol/ol.css'

function createBaseMapLayer(id: BaseMapId): TileLayer {
  if (id === 'satellite') {
    return new TileLayer({
      source: new XYZ({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        maxZoom: 19,
      }),
    })
  }
  return new TileLayer({ source: new OSM() })
}

export function MapView() {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<OlMap | null>(null)
  const { setMap, baseMapId } = useMapStore()

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    const map = new OlMap({
      target: mapRef.current,
      layers: [createBaseMapLayer(baseMapId)],
      view: new View({
        center: fromLonLat([104.9, 11.55]),
        zoom: 12,
      }),
      controls: defaultControls({ zoom: true, attribution: false }),
    })

    mapInstanceRef.current = map
    setMap(map)

    return () => {
      map.setTarget(undefined)
      mapInstanceRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map) return

    const layers = map.getLayers()
    layers.removeAt(0)
    layers.insertAt(0, createBaseMapLayer(baseMapId))
  }, [baseMapId])

  return <div ref={mapRef} className="w-full h-full" />
}
