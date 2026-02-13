import { create } from "zustand";
import apiClient from "@/api/client";
import type { Layer } from "@/types";

interface LayerState {
  layers: Layer[];
  activeLayerId: number | null;
  loading: boolean;
  fetchLayers: () => Promise<void>;
  createLayer: (
    name: string,
    options?: {
      layer_type?: string;
      geometry_type?: string;
      source_url?: string;
      wms_layers?: string;
      parent_id?: number | null;
    },
  ) => Promise<Layer>;
  updateLayer: (id: number, data: Partial<Layer>) => Promise<void>;
  deleteLayer: (id: number) => Promise<void>;
  setActiveLayer: (id: number | null) => void;
  reorderLayers: (orderedIds: number[]) => Promise<void>;
}

export const useLayerStore = create<LayerState>((set, get) => ({
  layers: [],
  activeLayerId: null,
  loading: false,

  fetchLayers: async () => {
    set({ loading: true });
    const { data } = await apiClient.get("/layers");
    set({ layers: data, loading: false });
  },

  createLayer: async (name, options = {}) => {
    const { data } = await apiClient.post("/layers", {
      name,
      layer_type: options.layer_type || "vector",
      geometry_type: options.geometry_type || "any",
      ...(options.source_url ? { source_url: options.source_url } : {}),
      ...(options.wms_layers ? { wms_layers: options.wms_layers } : {}),
      ...(options.parent_id ? { parent_id: options.parent_id } : {}),
    });
    set((state) => ({ layers: [...state.layers, data] }));
    return data;
  },

  updateLayer: async (id, updates) => {
    try {
      console.log("Updating layer", id, "with:", updates);
      const { data } = await apiClient.put(`/layers/${id}`, updates);
      console.log("Layer updated successfully:", data);
      set((state) => ({
        layers: state.layers.map((l) => (l.id === id ? data : l)),
      }));
    } catch (error) {
      console.error("Failed to update layer:", error);
      throw error;
    }
  },

  deleteLayer: async (id) => {
    await apiClient.delete(`/layers/${id}`);
    set((state) => ({
      layers: state.layers.filter((l) => l.id !== id),
      activeLayerId: state.activeLayerId === id ? null : state.activeLayerId,
    }));
  },

  setActiveLayer: (id) => set({ activeLayerId: id }),

  reorderLayers: async (orderedIds) => {
    await apiClient.post("/layers/reorder", { order: orderedIds });
    const { layers } = get();
    const reordered = orderedIds
      .map((id, i) => {
        const layer = layers.find((l) => l.id === id);
        return layer ? { ...layer, sort_order: i } : null;
      })
      .filter(Boolean) as Layer[];
    set({ layers: reordered });
  },
}));
