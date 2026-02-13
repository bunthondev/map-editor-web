import { useEffect, useCallback } from 'react'
import type VectorLayer from 'ol/layer/Vector'
import { useMapStore } from '@/stores/mapStore'
import { useSelectionStore } from '@/stores/selectionStore'
import { useFeatureStore } from '@/stores/featureStore'

export function useDeleteFeature(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore()
  const { selectedFeatureIds, deselectAll } = useSelectionStore()
  const { deleteFeature, drawMode } = useFeatureStore()

  const deleteSelected = useCallback(async () => {
    if (selectedFeatureIds.size === 0 || !olLayersRef.current) return

    const idsToDelete = Array.from(selectedFeatureIds)

    // Remove from OL sources
    olLayersRef.current.forEach((olLayer) => {
      const source = olLayer.getSource()
      if (!source) return
      for (const id of idsToDelete) {
        const olFeatures = source.getFeatures()
        const match = olFeatures.find((f) => f.get('_id') === id)
        if (match) {
          source.removeFeature(match)
        }
      }
    })

    // Clear OL Select interaction's internal collection
    if (map) {
      map.getInteractions().forEach((interaction) => {
        if ('getFeatures' in interaction && typeof interaction.getFeatures === 'function') {
          (interaction as { getFeatures: () => { clear: () => void } }).getFeatures().clear()
        }
      })
    }

    // Clear selection state
    deselectAll()

    // Delete from backend
    await Promise.all(idsToDelete.map((id) => deleteFeature(id)))
  }, [selectedFeatureIds, olLayersRef, map, deselectAll, deleteFeature])

  // Listen for Delete / Backspace key
  useEffect(() => {
    if (drawMode !== 'none') return

    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        // Don't trigger when typing in an input
        const target = e.target as HTMLElement
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return

        e.preventDefault()
        deleteSelected()
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [drawMode, deleteSelected])

  return deleteSelected
}
