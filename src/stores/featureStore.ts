import { create } from "zustand";
import apiClient from "@/api/client";
import type { DrawMode, GeoJSONFeatureCollection } from "@/types";
import { useHistoryStore } from "./historyStore";

interface LayerCacheEntry {
  features: GeoJSONFeatureCollection;
  loadedAt: number;
  bbox?: [number, number, number, number];
}

interface FeatureState {
  drawMode: DrawMode;
  freehand: boolean;
  layerCache: Map<number, LayerCacheEntry>;
  loadedLayers: Set<number>;
  setDrawMode: (mode: DrawMode) => void;
  setFreehand: (freehand: boolean) => void;
  loadFeatures: (
    layerId: number,
    bbox?: [number, number, number, number],
  ) => Promise<GeoJSONFeatureCollection | null>;
  loadFeaturesLazy: (
    layerId: number,
    bbox?: [number, number, number, number],
  ) => Promise<GeoJSONFeatureCollection | null>;
  invalidateLayerCache: (layerId: number) => void;
  clearLayerCache: () => void;
  isLayerLoaded: (layerId: number) => boolean;
  saveFeature: (
    layerId: number,
    data: {
      geometry: Record<string, unknown>;
      properties: Record<string, unknown>;
    },
  ) => Promise<{ id: number } | null>;
  updateFeature: (
    featureId: number,
    data: {
      geometry?: Record<string, unknown>;
      properties?: Record<string, unknown>;
    },
  ) => Promise<void>;
  deleteFeature: (featureId: number) => Promise<void>;
}

// Cache for storing feature state before updates (for undo)
const featureCache = new Map<
  number,
  {
    geometry?: Record<string, unknown>;
    properties?: Record<string, unknown>;
    layerId?: number;
  }
>();

// Cache for lazy loading
const layerCache = new Map<number, LayerCacheEntry>();
const loadedLayers = new Set<number>();

export const useFeatureStore = create<FeatureState>((set, get) => ({
  drawMode: "none",
  freehand: false,
  layerCache,
  loadedLayers,

  setDrawMode: (drawMode) => set({ drawMode }),
  setFreehand: (freehand) => set({ freehand }),

  loadFeatures: async (layerId, bbox) => {
    try {
      const params = bbox ? { bbox: bbox.join(",") } : undefined;
      const { data } = await apiClient.get(`/layers/${layerId}/features`, {
        params,
      });
      // Cache features for undo support
      const fc = data as GeoJSONFeatureCollection;
      fc.features.forEach((f) => {
        featureCache.set(f.id, {
          geometry: f.geometry as unknown as Record<string, unknown>,
          properties: { ...f.properties },
          layerId,
        });
      });
      return fc;
    } catch {
      return null;
    }
  },

  loadFeaturesLazy: async (layerId, bbox) => {
    // Check if already loaded with sufficient data
    const cached = layerCache.get(layerId);
    if (cached && !bbox) {
      // Return cached data if no bbox specified
      return cached.features;
    }

    // Check if bbox is covered by cached bbox
    if (cached?.bbox && bbox) {
      const [minX, minY, maxX, maxY] = bbox;
      const [cMinX, cMinY, cMaxX, cMaxY] = cached.bbox;
      if (minX >= cMinX && minY >= cMinY && maxX <= cMaxX && maxY <= cMaxY) {
        return cached.features;
      }
    }

    // Load fresh data
    const fc = await get().loadFeatures(layerId, bbox);
    if (fc) {
      layerCache.set(layerId, {
        features: fc,
        loadedAt: Date.now(),
        bbox,
      });
      loadedLayers.add(layerId);
      set({ loadedLayers: new Set(loadedLayers) });
    }
    return fc;
  },

  invalidateLayerCache: (layerId) => {
    layerCache.delete(layerId);
    loadedLayers.delete(layerId);
    set({ loadedLayers: new Set(loadedLayers) });
  },

  clearLayerCache: () => {
    layerCache.clear();
    loadedLayers.clear();
    set({ loadedLayers: new Set() });
  },

  isLayerLoaded: (layerId) => {
    return loadedLayers.has(layerId);
  },

  saveFeature: async (layerId, featureData) => {
    try {
      const { data } = await apiClient.post("/features", {
        layer_id: layerId,
        geometry: featureData.geometry,
        properties: featureData.properties,
      });

      // Push to history
      useHistoryStore.getState().pushAction({
        type: "create",
        featureId: data.id,
        layerId,
        before: null,
        after: {
          geometry: featureData.geometry,
          properties: featureData.properties,
        },
      });

      // Cache the new feature
      featureCache.set(data.id, {
        geometry: data.geometry as Record<string, unknown>,
        properties: data.properties,
        layerId,
      });

      return data;
    } catch {
      return null;
    }
  },

  updateFeature: async (featureId, data) => {
    const cached = featureCache.get(featureId);

    await apiClient.put(`/features/${featureId}`, data);

    // Push to history
    if (cached) {
      useHistoryStore.getState().pushAction({
        type: "update",
        featureId,
        layerId: cached.layerId ?? 0,
        before: { geometry: cached.geometry, properties: cached.properties },
        after: data,
      });
    }

    // Update cache
    featureCache.set(featureId, {
      ...cached,
      ...data,
    });
  },

  deleteFeature: async (featureId) => {
    const cached = featureCache.get(featureId);

    await apiClient.delete(`/features/${featureId}`);

    // Push to history
    if (cached) {
      useHistoryStore.getState().pushAction({
        type: "delete",
        featureId,
        layerId: cached.layerId ?? 0,
        before: { geometry: cached.geometry, properties: cached.properties },
        after: null,
      });
    }

    featureCache.delete(featureId);
  },
}));
