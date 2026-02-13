import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AppSettings {
  // Snapping settings
  snapToSharedBorders: boolean;
  snapTolerance: number; // pixels
  snapToVertices: boolean;
  snapToEdges: boolean;

  // Display settings
  showLabels: boolean;
  showFeatureCount: boolean;

  // Editing settings
  autoSave: boolean;
  confirmDelete: boolean;

  // Update functions
  setSnapToSharedBorders: (value: boolean) => void;
  setSnapTolerance: (value: number) => void;
  setSnapToVertices: (value: boolean) => void;
  setSnapToEdges: (value: boolean) => void;
  setShowLabels: (value: boolean) => void;
  setShowFeatureCount: (value: boolean) => void;
  setAutoSave: (value: boolean) => void;
  setConfirmDelete: (value: boolean) => void;

  // Reset
  resetToDefaults: () => void;
}

const defaultSettings = {
  snapToSharedBorders: false,
  snapTolerance: 12,
  snapToVertices: true,
  snapToEdges: true,
  showLabels: true,
  showFeatureCount: true,
  autoSave: false,
  confirmDelete: true,
};

export const useSettingsStore = create<AppSettings>()(
  persist(
    (set) => ({
      ...defaultSettings,

      setSnapToSharedBorders: (value) => set({ snapToSharedBorders: value }),
      setSnapTolerance: (value) => set({ snapTolerance: value }),
      setSnapToVertices: (value) => set({ snapToVertices: value }),
      setSnapToEdges: (value) => set({ snapToEdges: value }),
      setShowLabels: (value) => set({ showLabels: value }),
      setShowFeatureCount: (value) => set({ showFeatureCount: value }),
      setAutoSave: (value) => set({ autoSave: value }),
      setConfirmDelete: (value) => set({ confirmDelete: value }),

      resetToDefaults: () => set(defaultSettings),
    }),
    {
      name: "devkh-settings",
    },
  ),
);
