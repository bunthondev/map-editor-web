import { useEffect, useRef } from 'react'
import Overlay from 'ol/Overlay'
import type MapBrowserEvent from 'ol/MapBrowserEvent'
import type VectorLayer from 'ol/layer/Vector'
import { useMapStore } from '@/stores/mapStore'
import { useFeatureStore } from '@/stores/featureStore'

export function useFeaturePopup(_olLayersRef: React.RefObject<Map<number, VectorLayer> | null>) {
  const { map } = useMapStore()
  const { drawMode } = useFeatureStore()
  const overlayRef = useRef<Overlay | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  // Create overlay element once
  useEffect(() => {
    if (!map) return

    const container = document.createElement('div')
    container.className = 'ol-popup-info'
    container.style.cssText =
      'background: white; border: 1px solid #ccc; border-radius: 6px; padding: 8px 12px; ' +
      'font-size: 11px; max-width: 250px; box-shadow: 0 2px 8px rgba(0,0,0,0.15); ' +
      'pointer-events: none; white-space: nowrap;'
    containerRef.current = container

    const overlay = new Overlay({
      element: container,
      positioning: 'bottom-center',
      offset: [0, -10],
      stopEvent: false,
    })
    map.addOverlay(overlay)
    overlayRef.current = overlay

    return () => {
      map.removeOverlay(overlay)
      container.remove()
    }
  }, [map])

  // Pointer move handler — show popup on hover
  useEffect(() => {
    if (!map) return

    const handler = (e: MapBrowserEvent<PointerEvent>) => {
      const overlay = overlayRef.current
      const container = containerRef.current
      if (!overlay || !container) return

      // Don't show popup during drawing
      if (drawMode !== 'none') {
        overlay.setPosition(undefined)
        return
      }

      const pixel = e.pixel
      let found = false

      map.forEachFeatureAtPixel(pixel, (feature, layer) => {
        if (found) return
        // Skip non-vector layers and internal features (measure, topology)
        if (!layer) return
        const layerId = layer.get('layerId')
        if (!layerId) return

        const props = feature.getProperties()
        const id = props._id
        if (!id) return

        // Build popup content
        const entries: string[] = []
        entries.push(`<strong>ID:</strong> ${id}`)
        for (const [key, value] of Object.entries(props)) {
          if (key.startsWith('_') || key === 'geometry') continue
          if (value === null || value === undefined || value === '') continue
          const strVal = String(value)
          if (strVal.length > 50) continue // skip long values
          entries.push(`<strong>${key}:</strong> ${strVal}`)
        }

        if (entries.length > 0) {
          container.innerHTML = entries.slice(0, 6).join('<br>')
          if (entries.length > 6) {
            container.innerHTML += `<br><span style="color:#999">+${entries.length - 6} more</span>`
          }
          overlay.setPosition(e.coordinate)
          found = true
        }
      }, { hitTolerance: 4 })

      if (!found) {
        overlay.setPosition(undefined)
      }
    }

    map.on('pointermove', handler as never)
    return () => map.un('pointermove', handler as never)
  }, [map, drawMode])
}
