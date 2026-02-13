import { useEffect, useRef, useState } from 'react'
import Draw from 'ol/interaction/Draw'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import Overlay from 'ol/Overlay'
import { Style, Stroke, Fill, Circle } from 'ol/style'
import { LineString, Polygon } from 'ol/geom'
import { getArea, getLength } from 'ol/sphere'
import { useMapStore } from '@/stores/mapStore'

type MeasureType = 'distance' | 'area' | null

const measureStyle = new Style({
  fill: new Fill({ color: 'rgba(255, 255, 0, 0.1)' }),
  stroke: new Stroke({ color: '#ffcc33', width: 2, lineDash: [10, 10] }),
  image: new Circle({
    radius: 5,
    fill: new Fill({ color: '#ffcc33' }),
  }),
})

function formatLength(line: LineString): string {
  const length = getLength(line)
  if (length > 1000) return `${(length / 1000).toFixed(2)} km`
  return `${length.toFixed(1)} m`
}

function formatArea(polygon: Polygon): string {
  const area = getArea(polygon)
  if (area > 1_000_000) return `${(area / 1_000_000).toFixed(3)} km²`
  if (area > 10_000) return `${(area / 10_000).toFixed(2)} ha`
  return `${area.toFixed(1)} m²`
}

export function useMeasure() {
  const { map } = useMapStore()
  const [measureType, setMeasureType] = useState<MeasureType>(null)
  const [measurement, setMeasurement] = useState<string>('')
  const drawRef = useRef<Draw | null>(null)
  const layerRef = useRef<VectorLayer | null>(null)
  const sourceRef = useRef(new VectorSource())
  const overlayRef = useRef<Overlay | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)

  // Listen for measure mode events
  useEffect(() => {
    const handleMode = (e: Event) => {
      const mode = (e as CustomEvent).detail?.mode as MeasureType
      setMeasureType(mode)
    }
    const handleClear = () => {
      setMeasureType(null)
      setMeasurement('')
    }

    window.addEventListener('measure-mode', handleMode)
    window.addEventListener('measure-clear', handleClear)
    return () => {
      window.removeEventListener('measure-mode', handleMode)
      window.removeEventListener('measure-clear', handleClear)
    }
  }, [])

  // Create measure layer and tooltip overlay
  useEffect(() => {
    if (!map) return

    const layer = new VectorLayer({
      source: sourceRef.current,
      style: measureStyle,
      zIndex: 999,
    })
    map.addLayer(layer)
    layerRef.current = layer

    // Create tooltip element
    const el = document.createElement('div')
    el.className = 'ol-measure-tooltip'
    el.style.cssText = 'background: rgba(0,0,0,0.75); color: #fff; padding: 2px 8px; border-radius: 4px; font-size: 12px; white-space: nowrap; pointer-events: none;'
    tooltipRef.current = el

    const overlay = new Overlay({
      element: el,
      offset: [0, -15],
      positioning: 'bottom-center',
      stopEvent: false,
    })
    map.addOverlay(overlay)
    overlayRef.current = overlay

    return () => {
      map.removeLayer(layer)
      map.removeOverlay(overlay)
      layerRef.current = null
      overlayRef.current = null
    }
  }, [map])

  // Setup draw interaction for measuring
  useEffect(() => {
    if (!map) return

    // Cleanup previous
    if (drawRef.current) {
      map.removeInteraction(drawRef.current)
      drawRef.current = null
    }
    sourceRef.current.clear()
    if (tooltipRef.current) tooltipRef.current.textContent = ''
    setMeasurement('')

    if (!measureType) return

    const type = measureType === 'distance' ? 'LineString' : 'Polygon'

    const draw = new Draw({
      source: sourceRef.current,
      type: type as 'LineString' | 'Polygon',
      style: measureStyle,
    })

    let listener: (() => void) | null = null

    draw.on('drawstart', (e) => {
      sourceRef.current.clear()
      const sketch = e.feature

      listener = sketch.getGeometry()!.on('change', (evt) => {
        const geom = evt.target
        let output = ''
        let coord: number[] = []

        if (geom instanceof Polygon) {
          output = formatArea(geom)
          coord = geom.getInteriorPoint().getCoordinates()
        } else if (geom instanceof LineString) {
          output = formatLength(geom)
          coord = geom.getLastCoordinate()
        }

        if (tooltipRef.current) tooltipRef.current.textContent = output
        overlayRef.current?.setPosition(coord)
        setMeasurement(output)
      }) as unknown as () => void
    })

    draw.on('drawend', () => {
      if (listener) {
        // OL event listener - unset by not doing anything, the geometry stops changing
      }
    })

    map.addInteraction(draw)
    drawRef.current = draw

    return () => {
      if (drawRef.current) {
        map.removeInteraction(drawRef.current)
        drawRef.current = null
      }
    }
  }, [map, measureType])

  return { measureType, measurement }
}
