import { useCallback, useEffect } from 'react'
import VectorLayer from 'ol/layer/Vector'
import type VectorSource from 'ol/source/Vector'
import GeoJSON from 'ol/format/GeoJSON'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'
import { useSelectionStore } from '@/stores/selectionStore'
import { useLayerStore } from '@/stores/layerStore'
import { mergeGeometries } from '@/utils/geometry'

const geojsonFormat = new GeoJSON()

export function useMerge(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore()
  const { saveFeature, deleteFeature } = useFeatureStore()
  const { selectedFeatureIds, deselectAll } = useSelectionStore()
  const { activeLayerId } = useLayerStore()

  const mergeSelected = useCallback(async () => {
    if (selectedFeatureIds.size < 2 || !activeLayerId || !olLayersRef.current) return

    const idsToMerge = Array.from(selectedFeatureIds)

    // Collect all OL features and their source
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
      for (const id of idsToMerge) {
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

    if (featureData.length < 2) return

    // Merge geometries
    const geometries = featureData.map((d) => d.geometry)
    const mergedGeom = mergeGeometries(geometries)

    if (!mergedGeom) return

    // Use properties from the first feature (without internal props)
    const baseProps = { ...featureData[0].properties }
    delete baseProps._id
    delete baseProps._layer_id

    // Remove all originals from OL sources
    for (const d of featureData) {
      d.source.removeFeature(d.olFeature as Parameters<VectorSource['removeFeature']>[0])
    }

    // Clear OL Select interaction
    if (map) {
      map.getInteractions().forEach((interaction) => {
        if ('getFeatures' in interaction && typeof interaction.getFeatures === 'function') {
          (interaction as { getFeatures: () => { clear: () => void } }).getFeatures().clear()
        }
      })
    }

    // Delete all originals from backend
    await Promise.all(featureData.map((d) => deleteFeature(d.id)))

    // Save merged feature
    const saved = await saveFeature(activeLayerId, {
      geometry: mergedGeom as unknown as Record<string, unknown>,
      properties: baseProps,
    })

    if (saved) {
      // Add merged feature to the first source
      const newStr = JSON.stringify({
        type: 'Feature',
        geometry: mergedGeom,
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
  }, [
    selectedFeatureIds,
    activeLayerId,
    olLayersRef,
    map,
    saveFeature,
    deleteFeature,
    deselectAll,
  ])

  useEffect(() => {
    const handler = () => { mergeSelected() }
    window.addEventListener('merge-selected', handler)
    return () => window.removeEventListener('merge-selected', handler)
  }, [mergeSelected])

  return mergeSelected
}
