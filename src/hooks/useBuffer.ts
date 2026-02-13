import { useEffect, useRef, useCallback } from 'react'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import GeoJSON from 'ol/format/GeoJSON'
import { Style, Stroke, Fill } from 'ol/style'
import * as turf from '@turf/turf'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'
import { useSelectionStore } from '@/stores/selectionStore'
import { useLayerStore } from '@/stores/layerStore'

const geojsonFormat = new GeoJSON()

const previewStyle = new Style({
  stroke: new Stroke({ color: '#3b82f6', width: 2, lineDash: [6, 4] }),
  fill: new Fill({ color: 'rgba(59, 130, 246, 0.15)' }),
})

export function useBuffer(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore()
  const { saveFeature } = useFeatureStore()
  const { selectedFeatureIds, deselectAll } = useSelectionStore()
  const { activeLayerId } = useLayerStore()

  const previewLayerRef = useRef<VectorLayer | null>(null)
  const previewSourceRef = useRef<VectorSource | null>(null)

  // Ensure preview layer exists
  useEffect(() => {
    if (!map) return

    const source = new VectorSource()
    const layer = new VectorLayer({ source, style: previewStyle })
    layer.setZIndex(999)
    map.addLayer(layer)
    previewLayerRef.current = layer
    previewSourceRef.current = source

    return () => {
      map.removeLayer(layer)
      previewLayerRef.current = null
      previewSourceRef.current = null
    }
  }, [map])

  const updatePreview = useCallback(
    (distance: number) => {
      const source = previewSourceRef.current
      if (!source) return
      source.clear()

      if (selectedFeatureIds.size === 0 || !olLayersRef.current) return

      const ids = Array.from(selectedFeatureIds)

      olLayersRef.current.forEach((olLayer) => {
        const layerSource = olLayer.getSource()
        if (!layerSource) return
        for (const id of ids) {
          const f = layerSource.getFeatures().find((feat) => feat.get('_id') === id)
          if (!f) continue

          const str = geojsonFormat.writeFeature(f, {
            featureProjection: 'EPSG:3857',
            dataProjection: 'EPSG:4326',
          })
          const geojson = JSON.parse(str)

          const buffered = turf.buffer(turf.feature(geojson.geometry), distance, {
            units: 'meters',
          })
          if (!buffered) continue

          const bufferedStr = JSON.stringify({
            type: 'Feature',
            geometry: buffered.geometry,
            properties: {},
          })
          const olFeatures = geojsonFormat.readFeatures(bufferedStr, {
            featureProjection: 'EPSG:3857',
            dataProjection: 'EPSG:4326',
          })
          for (const of2 of olFeatures) {
            source.addFeature(of2)
          }
        }
      })
    },
    [selectedFeatureIds, olLayersRef],
  )

  const clearPreview = useCallback(() => {
    previewSourceRef.current?.clear()
  }, [])

  const applyBuffer = useCallback(
    async (distance: number) => {
      if (selectedFeatureIds.size === 0 || !activeLayerId || !olLayersRef.current) return

      const ids = Array.from(selectedFeatureIds)

      for (const olLayer of olLayersRef.current.values()) {
        const layerSource = olLayer.getSource()
        if (!layerSource) continue
        for (const id of ids) {
          const f = layerSource.getFeatures().find((feat) => feat.get('_id') === id)
          if (!f) continue

          const str = geojsonFormat.writeFeature(f, {
            featureProjection: 'EPSG:3857',
            dataProjection: 'EPSG:4326',
          })
          const geojson = JSON.parse(str)

          const buffered = turf.buffer(turf.feature(geojson.geometry), distance, {
            units: 'meters',
          })
          if (!buffered) continue

          const saved = await saveFeature(activeLayerId, {
            geometry: buffered.geometry as unknown as Record<string, unknown>,
            properties: {},
          })

          if (saved) {
            const newStr = JSON.stringify({
              type: 'Feature',
              geometry: buffered.geometry,
              properties: { _id: saved.id, _layer_id: activeLayerId },
            })
            const newOlFeatures = geojsonFormat.readFeatures(newStr, {
              featureProjection: 'EPSG:3857',
              dataProjection: 'EPSG:4326',
            })
            for (const nf of newOlFeatures) {
              nf.set('_id', saved.id)
              nf.set('_layer_id', activeLayerId)
              layerSource.addFeature(nf)
            }
          }
        }
      }

      clearPreview()
      deselectAll()
    },
    [selectedFeatureIds, activeLayerId, olLayersRef, saveFeature, deselectAll, clearPreview],
  )

  // Listen for custom events from Toolbar
  useEffect(() => {
    const onPreview = (e: Event) => {
      const dist = (e as CustomEvent).detail?.distance
      if (typeof dist === 'number') updatePreview(dist)
    }
    const onClear = () => clearPreview()
    const onApply = (e: Event) => {
      const dist = (e as CustomEvent).detail?.distance
      if (typeof dist === 'number') applyBuffer(dist)
    }

    window.addEventListener('buffer-preview', onPreview)
    window.addEventListener('buffer-clear', onClear)
    window.addEventListener('buffer-apply', onApply)
    return () => {
      window.removeEventListener('buffer-preview', onPreview)
      window.removeEventListener('buffer-clear', onClear)
      window.removeEventListener('buffer-apply', onApply)
    }
  }, [updatePreview, clearPreview, applyBuffer])
}
