import { useEffect, useCallback } from 'react'
import VectorLayer from 'ol/layer/Vector'
import type VectorSource from 'ol/source/Vector'
import GeoJSON from 'ol/format/GeoJSON'
import * as turf from '@turf/turf'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'
import { useSelectionStore } from '@/stores/selectionStore'
import { useLayerStore } from '@/stores/layerStore'

const geojsonFormat = new GeoJSON()

type BoolOp = 'intersect' | 'difference' | 'symmetric_difference'

export function useBooleanOps(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore()
  const { saveFeature, deleteFeature } = useFeatureStore()
  const { selectedFeatureIds, deselectAll } = useSelectionStore()
  const { activeLayerId } = useLayerStore()

  const performOp = useCallback(
    async (op: BoolOp) => {
      if (selectedFeatureIds.size !== 2 || !activeLayerId || !olLayersRef.current) return

      const ids = Array.from(selectedFeatureIds)
      const featureData: {
        id: number
        olFeature: unknown
        source: VectorSource
        geometry: GeoJSON.Geometry
        properties: Record<string, unknown>
      }[] = []

      olLayersRef.current.forEach((olLayer) => {
        const source = olLayer.getSource()
        if (!source) return
        for (const id of ids) {
          const f = source.getFeatures().find((feat) => feat.get('_id') === id)
          if (f) {
            const str = geojsonFormat.writeFeature(f, {
              featureProjection: 'EPSG:3857',
              dataProjection: 'EPSG:4326',
            })
            const geojson = JSON.parse(str)
            featureData.push({
              id,
              olFeature: f,
              source,
              geometry: geojson.geometry,
              properties: geojson.properties || {},
            })
          }
        }
      })

      if (featureData.length !== 2) return

      const a = turf.feature(featureData[0].geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon)
      const b = turf.feature(featureData[1].geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon)

      let result: GeoJSON.Feature | null = null
      const fc = turf.featureCollection([a, b]) as unknown as GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon>

      if (op === 'intersect') {
        result = turf.intersect(fc)
      } else if (op === 'difference') {
        result = turf.difference(fc)
      } else if (op === 'symmetric_difference') {
        // Symmetric difference = (A union B) - (A intersect B)
        const union = turf.union(fc)
        const inter = turf.intersect(fc)
        if (union && inter) {
          const fc2 = turf.featureCollection([union, inter]) as unknown as GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon>
          result = turf.difference(fc2)
        } else {
          result = union
        }
      }

      if (!result || !result.geometry) return

      // Remove originals from OL
      for (const d of featureData) {
        d.source.removeFeature(d.olFeature as Parameters<VectorSource['removeFeature']>[0])
      }

      // Clear Select interaction
      if (map) {
        map.getInteractions().forEach((interaction) => {
          if ('getFeatures' in interaction && typeof interaction.getFeatures === 'function') {
            (interaction as { getFeatures: () => { clear: () => void } }).getFeatures().clear()
          }
        })
      }

      // Delete originals from backend
      await Promise.all(featureData.map((d) => deleteFeature(d.id)))

      // Save result
      const baseProps = { ...featureData[0].properties }
      delete baseProps._id
      delete baseProps._layer_id

      const saved = await saveFeature(activeLayerId, {
        geometry: result.geometry as unknown as Record<string, unknown>,
        properties: baseProps,
      })

      if (saved) {
        const newStr = JSON.stringify({
          type: 'Feature',
          geometry: result.geometry,
          properties: { ...baseProps, _id: saved.id, _layer_id: activeLayerId },
        })
        const newOlFeatures = geojsonFormat.readFeatures(newStr, {
          featureProjection: 'EPSG:3857',
          dataProjection: 'EPSG:4326',
        })
        for (const f of newOlFeatures) {
          f.set('_id', saved.id)
          f.set('_layer_id', activeLayerId)
          featureData[0].source.addFeature(f)
        }
      }

      deselectAll()
    },
    [selectedFeatureIds, activeLayerId, olLayersRef, map, saveFeature, deleteFeature, deselectAll],
  )

  useEffect(() => {
    const handler = (e: Event) => {
      const op = (e as CustomEvent).detail?.op as BoolOp
      if (op) performOp(op)
    }
    window.addEventListener('boolean-op', handler)
    return () => window.removeEventListener('boolean-op', handler)
  }, [performOp])
}
