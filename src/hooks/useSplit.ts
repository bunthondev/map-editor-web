import { useEffect, useRef } from 'react'
import Draw from 'ol/interaction/Draw'
import type { DrawEvent } from 'ol/interaction/Draw'
import VectorSource from 'ol/source/Vector'
import VectorLayer from 'ol/layer/Vector'
import GeoJSON from 'ol/format/GeoJSON'
import { Style, Stroke } from 'ol/style'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'
import { useSelectionStore } from '@/stores/selectionStore'
import { useLayerStore } from '@/stores/layerStore'
import { splitGeometry } from '@/utils/geometry'

const geojsonFormat = new GeoJSON()

const splitLineStyle = new Style({
  stroke: new Stroke({ color: '#ef4444', width: 2, lineDash: [8, 4] }),
})

export function useSplit(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore()
  const { drawMode, setDrawMode, saveFeature, deleteFeature } = useFeatureStore()
  const { selectedFeatureIds, deselectAll } = useSelectionStore()
  const { activeLayerId } = useLayerStore()
  const drawRef = useRef<Draw | null>(null)
  const tempLayerRef = useRef<VectorLayer | null>(null)

  useEffect(() => {
    if (!map) return

    // Cleanup
    if (drawRef.current) {
      map.removeInteraction(drawRef.current)
      drawRef.current = null
    }
    if (tempLayerRef.current) {
      map.removeLayer(tempLayerRef.current)
      tempLayerRef.current = null
    }

    if (drawMode !== 'split') return
    if (selectedFeatureIds.size === 0 || !activeLayerId) return

    // Create a temporary layer for the split line visualization
    const tempSource = new VectorSource()
    const tempLayer = new VectorLayer({ source: tempSource, style: splitLineStyle })
    map.addLayer(tempLayer)
    tempLayerRef.current = tempLayer

    const draw = new Draw({
      source: tempSource,
      type: 'LineString',
      style: splitLineStyle,
    })

    draw.on('drawend', async (e: DrawEvent) => {
      // Convert drawn split line to GeoJSON (EPSG:4326)
      const splitLineStr = geojsonFormat.writeFeature(e.feature, {
        featureProjection: 'EPSG:3857',
        dataProjection: 'EPSG:4326',
      })
      const splitLineGeojson = JSON.parse(splitLineStr)

      const idsToSplit = Array.from(selectedFeatureIds)

      for (const featureId of idsToSplit) {
        // Find the OL feature in the layer source
        let targetOlFeature = null
        let targetSource: VectorSource | null = null

        olLayersRef.current?.forEach((olLayer) => {
          const source = olLayer.getSource()
          if (!source) return
          const f = source.getFeatures().find((feat) => feat.get('_id') === featureId)
          if (f) {
            targetOlFeature = f
            targetSource = source
          }
        })

        if (!targetOlFeature || !targetSource) continue

        const src = targetSource as VectorSource

        // Convert target feature to GeoJSON
        const targetStr = geojsonFormat.writeFeature(targetOlFeature, {
          featureProjection: 'EPSG:3857',
          dataProjection: 'EPSG:4326',
        })
        const targetGeojson = JSON.parse(targetStr)
        const targetGeom = targetGeojson.geometry
        const targetProps = targetGeojson.properties || {}

        // Remove internal props before saving
        const cleanProps = { ...targetProps }
        delete cleanProps._id
        delete cleanProps._layer_id

        // Perform the split
        const resultGeometries = splitGeometry(targetGeom, splitLineGeojson.geometry)

        if (resultGeometries.length <= 1) continue // No split occurred

        // Remove original from OL source
        src.removeFeature(targetOlFeature)

        // Delete original from backend
        await deleteFeature(featureId)

        // Save each split piece
        for (const geom of resultGeometries) {
          const saved = await saveFeature(activeLayerId, {
            geometry: geom as unknown as Record<string, unknown>,
            properties: cleanProps,
          })

          if (saved) {
            // Add new feature to OL source
            const newFeatureStr = JSON.stringify({
              type: 'Feature',
              geometry: geom,
              properties: { ...cleanProps, _id: saved.id, _layer_id: activeLayerId },
            })
            const newOlFeatures = geojsonFormat.readFeatures(newFeatureStr, {
              featureProjection: 'EPSG:3857',
              dataProjection: 'EPSG:4326',
            })
            for (const f of newOlFeatures) {
              f.set('_id', saved.id)
              f.set('_layer_id', activeLayerId)
              src.addFeature(f)
            }
          }
        }
      }

      // Clear selection and temp layer
      deselectAll()
      tempSource.clear()

      // Clear OL Select interaction
      map.getInteractions().forEach((interaction) => {
        if ('getFeatures' in interaction && typeof interaction.getFeatures === 'function') {
          (interaction as { getFeatures: () => { clear: () => void } }).getFeatures().clear()
        }
      })

      // Switch back to select mode
      setDrawMode('none')
    })

    map.addInteraction(draw)
    drawRef.current = draw

    // Delete/Backspace removes last drawn point
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const target = e.target as HTMLElement
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
        e.preventDefault()
        drawRef.current?.removeLastPoint()
      }
    }
    window.addEventListener('keydown', keyHandler)

    return () => {
      window.removeEventListener('keydown', keyHandler)
      if (drawRef.current) {
        map.removeInteraction(drawRef.current)
        drawRef.current = null
      }
      if (tempLayerRef.current) {
        map.removeLayer(tempLayerRef.current)
        tempLayerRef.current = null
      }
    }
  }, [
    map,
    drawMode,
    selectedFeatureIds,
    activeLayerId,
    saveFeature,
    deleteFeature,
    deselectAll,
    setDrawMode,
    olLayersRef,
  ])
}
