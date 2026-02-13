import { useEffect, useRef } from 'react'
import Snap from 'ol/interaction/Snap'
import type VectorLayer from 'ol/layer/Vector'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'

export function useSnap(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore()
  const { drawMode } = useFeatureStore()
  const snapsRef = useRef<Snap[]>([])

  useEffect(() => {
    if (!map) return

    // Remove existing snap interactions
    for (const snap of snapsRef.current) {
      map.removeInteraction(snap)
    }
    snapsRef.current = []

    // Snap is useful during drawing, splitting, and select mode (for modify)
    if (!olLayersRef.current) return

    // Add a Snap interaction for each vector layer source
    olLayersRef.current.forEach((olLayer) => {
      const source = olLayer.getSource()
      if (!source) return

      const snap = new Snap({
        source,
        pixelTolerance: 12,
      })
      map.addInteraction(snap)
      snapsRef.current.push(snap)
    })

    return () => {
      for (const snap of snapsRef.current) {
        map.removeInteraction(snap)
      }
      snapsRef.current = []
    }
  }, [map, drawMode, olLayersRef])
}
