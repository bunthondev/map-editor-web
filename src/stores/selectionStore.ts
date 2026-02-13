import { create } from "zustand";

interface SelectionState {
  selectedFeatureIds: Set<number>;
  selectFeature: (id: number, additive?: boolean) => void;
  deselectFeature: (id: number) => void;
  deselectAll: () => void;
  selectMultiple: (ids: number[]) => void;
}

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedFeatureIds: new Set<number>(),

  selectFeature: (id, additive = false) =>
    set((state) => {
      const next = additive
        ? new Set(state.selectedFeatureIds)
        : new Set<number>();
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return { selectedFeatureIds: next };
    }),

  deselectFeature: (id) =>
    set((state) => {
      const next = new Set(state.selectedFeatureIds);
      next.delete(id);
      return { selectedFeatureIds: next };
    }),

  deselectAll: () => set({ selectedFeatureIds: new Set<number>() }),

  selectMultiple: (ids) => set({ selectedFeatureIds: new Set(ids) }),
}));
