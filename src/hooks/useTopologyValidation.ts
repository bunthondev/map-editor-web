import { useEffect, useRef, useState } from 'react'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import { fromLonLat } from 'ol/proj'
import { Style, Circle, Fill, Stroke, Text } from 'ol/style'
import { useMapStore } from '@/stores/mapStore'
import apiClient from '@/api/client'

interface TopologyError {
  type: 'self_intersection' | 'overlap' | 'duplicate'
  feature_id?: number
  feature_ids?: number[]
  message: string
  location: { type: string; coordinates: number[] } | null
}

interface ValidationResult {
  layer_id: number
  error_count: number
  errors: TopologyError[]
}

const errorStyles: Record<string, Style> = {
  self_intersection: new Style({
    image: new Circle({
      radius: 8,
      fill: new Fill({ color: 'rgba(255, 0, 0, 0.7)' }),
      stroke: new Stroke({ color: '#fff', width: 2 }),
    }),
    text: new Text({
      text: '!',
      fill: new Fill({ color: '#fff' }),
      font: 'bold 12px sans-serif',
      offsetY: 1,
    }),
  }),
  overlap: new Style({
    image: new Circle({
      radius: 8,
      fill: new Fill({ color: 'rgba(255, 165, 0, 0.7)' }),
      stroke: new Stroke({ color: '#fff', width: 2 }),
    }),
    text: new Text({
      text: '⊕',
      fill: new Fill({ color: '#fff' }),
      font: 'bold 10px sans-serif',
      offsetY: 1,
    }),
  }),
  duplicate: new Style({
    image: new Circle({
      radius: 8,
      fill: new Fill({ color: 'rgba(128, 0, 128, 0.7)' }),
      stroke: new Stroke({ color: '#fff', width: 2 }),
    }),
    text: new Text({
      text: '=',
      fill: new Fill({ color: '#fff' }),
      font: 'bold 12px sans-serif',
      offsetY: 1,
    }),
  }),
}

export function useTopologyValidation() {
  const { map } = useMapStore()
  const layerRef = useRef<VectorLayer | null>(null)
  const sourceRef = useRef(new VectorSource())
  const [errors, setErrors] = useState<TopologyError[]>([])
  const [validating, setValidating] = useState(false)

  // Create validation layer
  useEffect(() => {
    if (!map) return

    const layer = new VectorLayer({
      source: sourceRef.current,
      zIndex: 1000,
    })
    map.addLayer(layer)
    layerRef.current = layer

    return () => {
      map.removeLayer(layer)
      layerRef.current = null
    }
  }, [map])

  // Listen for validate events
  useEffect(() => {
    const handleValidate = async (e: Event) => {
      const layerId = (e as CustomEvent).detail?.layerId
      if (!layerId) return

      setValidating(true)
      sourceRef.current.clear()

      try {
        const { data } = await apiClient.get<ValidationResult>(`/layers/${layerId}/validate`)
        setErrors(data.errors)

        // Add error markers to map
        data.errors.forEach((err, idx) => {
          if (!err.location?.coordinates) return
          const coords = fromLonLat(err.location.coordinates)
          const feature = new Feature({
            geometry: new Point(coords),
            errorType: err.type,
            errorMessage: err.message,
            errorIndex: idx,
          })
          feature.setStyle(errorStyles[err.type] || errorStyles.self_intersection)
          sourceRef.current.addFeature(feature)
        })
      } catch (err) {
        console.error('Validation failed:', err)
      } finally {
        setValidating(false)
      }
    }

    const handleClear = () => {
      sourceRef.current.clear()
      setErrors([])
    }

    window.addEventListener('topology-validate', handleValidate)
    window.addEventListener('topology-clear', handleClear)
    return () => {
      window.removeEventListener('topology-validate', handleValidate)
      window.removeEventListener('topology-clear', handleClear)
    }
  }, [])

  return { errors, validating }
}
