import { useEffect, useRef } from 'react'
import Draw from 'ol/interaction/Draw'
import type { DrawEvent } from 'ol/interaction/Draw'
import VectorSource from 'ol/source/Vector'
import VectorLayer from 'ol/layer/Vector'
import GeoJSON from 'ol/format/GeoJSON'
import { Style, Stroke, Fill } from 'ol/style'
import * as turf from '@turf/turf'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'
import { useSelectionStore } from '@/stores/selectionStore'

const geojsonFormat = new GeoJSON()

const holeStyle = new Style({
  stroke: new Stroke({ color: '#ef4444', width: 2, lineDash: [6, 4] }),
  fill: new Fill({ color: 'rgba(239, 68, 68, 0.1)' }),
})

export function useHole(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore()
  const { drawMode, setDrawMode, updateFeature } = useFeatureStore()
  const { selectedFeatureIds, deselectAll } = useSelectionStore()
  const drawRef = useRef<Draw | null>(null)
  const tempLayerRef = useRef<VectorLayer | null>(null)

  useEffect(() => {
    if (!map) return

    if (drawRef.current) {
      map.removeInteraction(drawRef.current)
      drawRef.current = null
    }
    if (tempLayerRef.current) {
      map.removeLayer(tempLayerRef.current)
      tempLayerRef.current = null
    }

    if (drawMode !== 'hole') return
    if (selectedFeatureIds.size !== 1 || !olLayersRef.current) return

    const targetId = Array.from(selectedFeatureIds)[0]

    // Find target feature
    let targetOlFeature: ReturnType<VectorSource['getFeatures']>[0] | null = null
    let targetSource: VectorSource | null = null

    olLayersRef.current.forEach((olLayer) => {
      const source = olLayer.getSource()
      if (!source) return
      const f = source.getFeatures().find((feat) => feat.get('_id') === targetId)
      if (f) {
        targetOlFeature = f
        targetSource = source
      }
    })

    if (!targetOlFeature || !targetSource) return

    // Check it's a polygon
    const targetStr = geojsonFormat.writeFeature(targetOlFeature, {
      featureProjection: 'EPSG:3857',
      dataProjection: 'EPSG:4326',
    })
    const targetGeojson = JSON.parse(targetStr)
    if (targetGeojson.geometry.type !== 'Polygon' && targetGeojson.geometry.type !== 'MultiPolygon') {
      setDrawMode('none')
      return
    }

    const tempSource = new VectorSource()
    const tempLayer = new VectorLayer({ source: tempSource, style: holeStyle })
    map.addLayer(tempLayer)
    tempLayerRef.current = tempLayer

    const draw = new Draw({
      source: tempSource,
      type: 'Polygon',
      style: holeStyle,
    })

    draw.on('drawend', async (e: DrawEvent) => {
      const holeStr = geojsonFormat.writeFeature(e.feature, {
        featureProjection: 'EPSG:3857',
        dataProjection: 'EPSG:4326',
      })
      const holeGeojson = JSON.parse(holeStr)

      // Use turf.difference to cut the hole
      const original = turf.feature(targetGeojson.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon)
      const hole = turf.feature(holeGeojson.geometry as GeoJSON.Polygon)
      const result = turf.difference(turf.featureCollection([original, hole]) as unknown as GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon>)

      if (result && result.geometry) {
        // Update the feature with the new geometry (with hole)
        await updateFeature(targetId, {
          geometry: result.geometry as unknown as Record<string, unknown>,
        })

        // Update OL feature
        const src = targetSource as VectorSource
        src.removeFeature(targetOlFeature!)

        const newStr = JSON.stringify({
          type: 'Feature',
          geometry: result.geometry,
          properties: targetGeojson.properties,
        })
        const newOlFeatures = geojsonFormat.readFeatures(newStr, {
          featureProjection: 'EPSG:3857',
          dataProjection: 'EPSG:4326',
        })
        for (const f of newOlFeatures) {
          f.set('_id', targetId)
          f.set('_layer_id', targetGeojson.properties._layer_id)
          src.addFeature(f)
        }
      }

      tempSource.clear()
      deselectAll()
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
    olLayersRef,
    updateFeature,
    deselectAll,
    setDrawMode,
  ])
}
