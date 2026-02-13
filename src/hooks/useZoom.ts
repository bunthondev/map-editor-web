import { useEffect } from 'react'
import type VectorLayer from 'ol/layer/Vector'
import { useMapStore } from '@/stores/mapStore'

export function useZoom(olLayersRef: React.RefObject<Map<number, VectorLayer> | null>) {
  const { map } = useMapStore()

  // Zoom to layer extent
  useEffect(() => {
    const handler = (e: Event) => {
      if (!map) return
      const layerId = (e as CustomEvent).detail?.layerId as number
      if (!layerId) return

      const olLayer = olLayersRef.current?.get(layerId)
      if (!olLayer) return

      const source = olLayer.getSource()
      if (!source) return

      const extent = source.getExtent()
      if (!extent || extent.every((v) => !isFinite(v))) return

      map.getView().fit(extent, { padding: [50, 50, 50, 50], duration: 500, maxZoom: 18 })
    }

    window.addEventListener('zoom-to-layer', handler)
    return () => window.removeEventListener('zoom-to-layer', handler)
  }, [map, olLayersRef])

  // Zoom to specific feature
  useEffect(() => {
    const handler = (e: Event) => {
      if (!map) return
      const featureId = (e as CustomEvent).detail?.featureId as number
      if (!featureId) return

      // Find feature across all vector layers
      for (const [, olLayer] of olLayersRef.current ?? []) {
        const source = olLayer.getSource()
        if (!source) continue

        const feature = source.getFeatures().find((f) => f.get('_id') === featureId)
        if (feature) {
          const extent = feature.getGeometry()?.getExtent()
          if (extent) {
            map.getView().fit(extent, { padding: [100, 100, 100, 100], duration: 500, maxZoom: 18 })
          }
          return
        }
      }
    }

    window.addEventListener('zoom-to-feature', handler)
    return () => window.removeEventListener('zoom-to-feature', handler)
  }, [map, olLayersRef])
}
