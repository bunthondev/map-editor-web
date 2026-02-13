import { useEffect, useRef } from 'react'
import Draw from 'ol/interaction/Draw'
import type { DrawEvent } from 'ol/interaction/Draw'
import GeoJSON from 'ol/format/GeoJSON'
import type VectorLayer from 'ol/layer/Vector'
import type { Coordinate } from 'ol/coordinate'
import { LineString, Polygon } from 'ol/geom'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'
import { useLayerStore } from '@/stores/layerStore'

const DRAW_TYPE_MAP: Record<string, string> = {
  point: 'Point',
  linestring: 'LineString',
  polygon: 'Polygon',
}

const geojsonFormat = new GeoJSON()

const ANGLE_SNAP_DEG = 15
const ANGLE_SNAP_RAD = (ANGLE_SNAP_DEG * Math.PI) / 180

function snapAngle(prev: Coordinate, current: Coordinate): Coordinate {
  const dx = current[0] - prev[0]
  const dy = current[1] - prev[1]
  const dist = Math.sqrt(dx * dx + dy * dy)
  const angle = Math.atan2(dy, dx)
  const snappedAngle = Math.round(angle / ANGLE_SNAP_RAD) * ANGLE_SNAP_RAD
  return [prev[0] + dist * Math.cos(snappedAngle), prev[1] + dist * Math.sin(snappedAngle)]
}

export function useDrawing(olLayersRef: React.RefObject<Map<number, VectorLayer> | null>) {
  const { map } = useMapStore()
  const { drawMode, freehand, saveFeature } = useFeatureStore()
  const { activeLayerId } = useLayerStore()
  const drawRef = useRef<Draw | null>(null)
  const shiftRef = useRef(false)

  // Track Shift key state
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.key === 'Shift') shiftRef.current = true }
    const up = (e: KeyboardEvent) => { if (e.key === 'Shift') shiftRef.current = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  useEffect(() => {
    if (!map) return

    // Remove existing draw interaction
    if (drawRef.current) {
      map.removeInteraction(drawRef.current)
      drawRef.current = null
    }

    if (drawMode === 'none' || !activeLayerId) return

    const olType = DRAW_TYPE_MAP[drawMode]
    if (!olType) return

    const olLayer = olLayersRef.current?.get(activeLayerId)
    if (!olLayer) return
    const source = olLayer.getSource()
    if (!source) return

    // Geometry function for angle constraint when Shift is held
    const geometryFunction = olType === 'LineString'
      ? (coordinates: unknown, geometry?: LineString) => {
          const coords = coordinates as Coordinate[]
          if (shiftRef.current && coords.length >= 2) {
            const snapped = [...coords]
            snapped[snapped.length - 1] = snapAngle(
              snapped[snapped.length - 2],
              snapped[snapped.length - 1],
            )
            if (!geometry) { geometry = new LineString(snapped) } else { geometry.setCoordinates(snapped) }
          } else {
            if (!geometry) { geometry = new LineString(coords) } else { geometry.setCoordinates(coords) }
          }
          return geometry
        }
      : olType === 'Polygon'
        ? (coordinates: unknown, geometry?: Polygon) => {
            const rings = coordinates as Coordinate[][]
            const coords = rings[0]
            if (shiftRef.current && coords.length >= 2) {
              const snapped = [...coords]
              const idx = snapped.length - 1
              snapped[idx] = snapAngle(snapped[idx - 1], snapped[idx])
              if (!geometry) { geometry = new Polygon([snapped]) } else { geometry.setCoordinates([snapped]) }
            } else {
              if (!geometry) { geometry = new Polygon(rings) } else { geometry.setCoordinates(rings) }
            }
            return geometry
          }
        : undefined

    const draw = new Draw({
      source,
      type: olType as 'Point' | 'LineString' | 'Polygon',
      freehand: freehand && olType !== 'Point',
      ...(geometryFunction ? { geometryFunction: geometryFunction as never } : {}),
    })

    draw.on('drawend', async (e: DrawEvent) => {
      const geojsonStr = geojsonFormat.writeFeature(e.feature, {
        featureProjection: 'EPSG:3857',
        dataProjection: 'EPSG:4326',
      })
      const geojsonObj = JSON.parse(geojsonStr)

      const savedFeature = await saveFeature(activeLayerId, {
        geometry: geojsonObj.geometry,
        properties: geojsonObj.properties || {},
      })

      if (savedFeature) {
        e.feature.setId(savedFeature.id)
        e.feature.set('_id', savedFeature.id)
        e.feature.set('_layer_id', activeLayerId)
      }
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
    }
  }, [map, drawMode, freehand, activeLayerId, saveFeature, olLayersRef])
}
