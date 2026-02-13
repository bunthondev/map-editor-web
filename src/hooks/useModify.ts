import { useEffect, useRef, useCallback } from 'react'
import Modify from 'ol/interaction/Modify'
import Collection from 'ol/Collection'
import GeoJSON from 'ol/format/GeoJSON'
import type OlFeature from 'ol/Feature'
import type VectorLayer from 'ol/layer/Vector'
import { useMapStore } from '@/stores/mapStore'
import { useSelectionStore } from '@/stores/selectionStore'
import { useFeatureStore } from '@/stores/featureStore'

const geojsonFormat = new GeoJSON()

// Debounce: batch rapid modify events into a single save per feature
const pendingSaves = new Map<number, { geometry: Record<string, unknown>; timer: ReturnType<typeof setTimeout> }>()

export function useModify(olLayersRef: React.RefObject<Map<number, VectorLayer> | null>) {
  const { map } = useMapStore()
  const { selectedFeatureIds } = useSelectionStore()
  const { updateFeature, drawMode } = useFeatureStore()
  const modifyRef = useRef<Modify | null>(null)

  const debouncedUpdate = useCallback(
    (id: number, geometry: Record<string, unknown>) => {
      const existing = pendingSaves.get(id)
      if (existing) clearTimeout(existing.timer)

      const timer = setTimeout(() => {
        updateFeature(id, { geometry })
        pendingSaves.delete(id)
      }, 300)

      pendingSaves.set(id, { geometry, timer })
    },
    [updateFeature],
  )

  useEffect(() => {
    if (!map) return

    // Remove existing modify interaction
    if (modifyRef.current) {
      map.removeInteraction(modifyRef.current)
      modifyRef.current = null
    }

    if (drawMode !== 'none' || selectedFeatureIds.size === 0) return

    // Collect OL Feature objects that match selected IDs
    const selectedOlFeatures = new Collection<OlFeature>()

    olLayersRef.current?.forEach((olLayer) => {
      const source = olLayer.getSource()
      source?.getFeatures().forEach((f) => {
        if (selectedFeatureIds.has(f.get('_id') as number)) {
          selectedOlFeatures.push(f)
        }
      })
    })

    if (selectedOlFeatures.getLength() === 0) return

    const modify = new Modify({ features: selectedOlFeatures })

    modify.on('modifyend', (e) => {
      e.features.forEach((f) => {
        const id = f.get('_id') as number
        if (!id) return

        const geojsonStr = geojsonFormat.writeFeature(f, {
          featureProjection: 'EPSG:3857',
          dataProjection: 'EPSG:4326',
        })
        const geojsonObj = JSON.parse(geojsonStr)

        debouncedUpdate(id, geojsonObj.geometry)
      })
    })

    map.addInteraction(modify)
    modifyRef.current = modify

    return () => {
      if (modifyRef.current) {
        map.removeInteraction(modifyRef.current)
        modifyRef.current = null
      }
    }
  }, [map, selectedFeatureIds, debouncedUpdate, drawMode, olLayersRef])

  // Flush pending saves on unmount
  useEffect(() => {
    return () => {
      pendingSaves.forEach(({ geometry, timer }, id) => {
        clearTimeout(timer)
        updateFeature(id, { geometry })
      })
      pendingSaves.clear()
    }
  }, [updateFeature])
}
