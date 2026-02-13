import { useEffect, useRef, useCallback } from 'react'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import GeoJSON from 'ol/format/GeoJSON'
import { Style, Stroke, Fill } from 'ol/style'
import * as turf from '@turf/turf'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'
import { useSelectionStore } from '@/stores/selectionStore'

const geojsonFormat = new GeoJSON()

const previewStyle = new Style({
  stroke: new Stroke({ color: '#22c55e', width: 2, lineDash: [6, 4] }),
  fill: new Fill({ color: 'rgba(34, 197, 94, 0.15)' }),
})

export function useSimplify(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore()
  const { updateFeature } = useFeatureStore()
  const { selectedFeatureIds, deselectAll } = useSelectionStore()

  const previewLayerRef = useRef<VectorLayer | null>(null)
  const previewSourceRef = useRef<VectorSource | null>(null)

  useEffect(() => {
    if (!map) return
    const source = new VectorSource()
    const layer = new VectorLayer({ source, style: previewStyle })
    layer.setZIndex(998)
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
    (tolerance: number) => {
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
          const simplified = turf.simplify(turf.feature(geojson.geometry), {
            tolerance: tolerance / 100000, // convert to degrees roughly
            highQuality: true,
          })
          if (!simplified) continue

          const sStr = JSON.stringify({
            type: 'Feature',
            geometry: simplified.geometry,
            properties: {},
          })
          const olFeatures = geojsonFormat.readFeatures(sStr, {
            featureProjection: 'EPSG:3857',
            dataProjection: 'EPSG:4326',
          })
          for (const of2 of olFeatures) source.addFeature(of2)
        }
      })
    },
    [selectedFeatureIds, olLayersRef],
  )

  const clearPreview = useCallback(() => {
    previewSourceRef.current?.clear()
  }, [])

  const applySimplify = useCallback(
    async (tolerance: number) => {
      if (selectedFeatureIds.size === 0 || !olLayersRef.current) return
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
          const simplified = turf.simplify(turf.feature(geojson.geometry), {
            tolerance: tolerance / 100000,
            highQuality: true,
          })
          if (!simplified) continue

          await updateFeature(id, {
            geometry: simplified.geometry as unknown as Record<string, unknown>,
          })

          // Update OL feature
          layerSource.removeFeature(f)
          const newStr = JSON.stringify({
            type: 'Feature',
            geometry: simplified.geometry,
            properties: geojson.properties,
          })
          const newOlFeatures = geojsonFormat.readFeatures(newStr, {
            featureProjection: 'EPSG:3857',
            dataProjection: 'EPSG:4326',
          })
          for (const nf of newOlFeatures) {
            nf.set('_id', id)
            nf.set('_layer_id', geojson.properties._layer_id)
            layerSource.addFeature(nf)
          }
        }
      }

      clearPreview()
      deselectAll()
    },
    [selectedFeatureIds, olLayersRef, updateFeature, deselectAll, clearPreview],
  )

  useEffect(() => {
    const onPreview = (e: Event) => {
      const t = (e as CustomEvent).detail?.tolerance
      if (typeof t === 'number') updatePreview(t)
    }
    const onClear = () => clearPreview()
    const onApply = (e: Event) => {
      const t = (e as CustomEvent).detail?.tolerance
      if (typeof t === 'number') applySimplify(t)
    }

    window.addEventListener('simplify-preview', onPreview)
    window.addEventListener('simplify-clear', onClear)
    window.addEventListener('simplify-apply', onApply)
    return () => {
      window.removeEventListener('simplify-preview', onPreview)
      window.removeEventListener('simplify-clear', onClear)
      window.removeEventListener('simplify-apply', onApply)
    }
  }, [updatePreview, clearPreview, applySimplify])
}
