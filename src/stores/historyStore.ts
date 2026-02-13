import { create } from 'zustand'
import apiClient from '@/api/client'

interface EditAction {
  type: 'create' | 'update' | 'delete'
  featureId: number
  layerId: number
  before: { geometry?: Record<string, unknown>; properties?: Record<string, unknown>; status?: string } | null
  after: { geometry?: Record<string, unknown>; properties?: Record<string, unknown>; status?: string } | null
}

interface HistoryState {
  undoStack: EditAction[]
  redoStack: EditAction[]
  pushAction: (action: EditAction) => void
  undo: () => Promise<void>
  redo: () => Promise<void>
  canUndo: () => boolean
  canRedo: () => boolean
  clear: () => void
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  undoStack: [],
  redoStack: [],

  pushAction: (action) => {
    set((state) => ({
      undoStack: [...state.undoStack, action],
      redoStack: [],
    }))
  },

  canUndo: () => get().undoStack.length > 0,
  canRedo: () => get().redoStack.length > 0,

  undo: async () => {
    const { undoStack } = get()
    if (undoStack.length === 0) return

    const action = undoStack[undoStack.length - 1]

    try {
      if (action.type === 'create') {
        // Undo create = soft delete
        await apiClient.delete(`/features/${action.featureId}`)
      } else if (action.type === 'update' && action.before) {
        // Undo update = restore before state
        await apiClient.put(`/features/${action.featureId}`, action.before)
      } else if (action.type === 'delete' && action.before) {
        // Undo delete = recreate with original data
        const resp = await apiClient.post('/features', {
          layer_id: action.layerId,
          geometry: action.before.geometry,
          properties: action.before.properties,
        })
        // Update action's featureId to the new one for redo
        action.after = { ...action.after, status: 'history' }
        action.featureId = resp.data.id
      }

      set((state) => ({
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, action],
      }))

      // Dispatch reload
      window.dispatchEvent(
        new CustomEvent('layer-reload', { detail: { layerId: action.layerId } }),
      )
    } catch (err) {
      console.error('Undo failed:', err)
    }
  },

  redo: async () => {
    const { redoStack } = get()
    if (redoStack.length === 0) return

    const action = redoStack[redoStack.length - 1]

    try {
      if (action.type === 'create' && action.after) {
        // Redo create = recreate
        const resp = await apiClient.post('/features', {
          layer_id: action.layerId,
          geometry: action.after.geometry,
          properties: action.after.properties,
        })
        action.featureId = resp.data.id
      } else if (action.type === 'update' && action.after) {
        // Redo update = apply after state
        await apiClient.put(`/features/${action.featureId}`, action.after)
      } else if (action.type === 'delete') {
        // Redo delete = soft delete again
        await apiClient.delete(`/features/${action.featureId}`)
      }

      set((state) => ({
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, action],
      }))

      window.dispatchEvent(
        new CustomEvent('layer-reload', { detail: { layerId: action.layerId } }),
      )
    } catch (err) {
      console.error('Redo failed:', err)
    }
  },

  clear: () => set({ undoStack: [], redoStack: [] }),
}))
