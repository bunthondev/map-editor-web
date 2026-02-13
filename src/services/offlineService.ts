import apiClient from "@/api/client";
import { offlineDB, type OfflineChange } from "./offlineDB";

class OfflineService {
  private isOnline = navigator.onLine;

  constructor() {
    window.addEventListener("online", () => {
      this.isOnline = true;
      this.syncChanges();
    });
    window.addEventListener("offline", () => {
      this.isOnline = false;
    });
  }

  isOffline(): boolean {
    return !this.isOnline;
  }

  /**
   * Sync a layer for offline use
   */
  async syncLayer(
    layerId: number,
    syncType: "full" | "bbox" | "selected" = "full",
    options?: {
      bbox?: [number, number, number, number];
      featureIds?: number[];
    },
  ): Promise<void> {
    const { data } = await apiClient.post(`/layers/${layerId}/offline/sync`, {
      sync_type: syncType,
      bbox: options?.bbox,
      feature_ids: options?.featureIds,
      expires_days: 7,
    });

    await offlineDB.saveLayer({
      id: layerId,
      name: data.sync.metadata.layer_name,
      layer_type: "vector",
      geometry_type: data.sync.metadata.geometry_type,
      synced_at: data.sync.synced_at,
      expires_at: data.sync.expires_at,
      features: data.features,
    });
  }

  /**
   * Get offline layer data
   */
  async getOfflineLayer(layerId: number) {
    const layer = await offlineDB.getLayer(layerId);
    if (!layer) return null;

    // Check if expired
    if (new Date(layer.expires_at) < new Date()) {
      await offlineDB.deleteLayer(layerId);
      return null;
    }

    return layer;
  }

  /**
   * Get all offline layers
   */
  async getAllOfflineLayers() {
    const layers = await offlineDB.getAllLayers();
    const now = new Date();

    // Filter out expired layers
    const validLayers = layers.filter(
      (layer) => new Date(layer.expires_at) > now,
    );

    // Remove expired ones
    for (const layer of layers) {
      if (new Date(layer.expires_at) <= now) {
        await offlineDB.deleteLayer(layer.id);
      }
    }

    return validLayers;
  }

  /**
   * Remove offline layer
   */
  async removeOfflineLayer(layerId: number): Promise<void> {
    await apiClient.delete(`/layers/${layerId}/offline`);
    await offlineDB.deleteLayer(layerId);
  }

  /**
   * Queue a change made while offline
   */
  async queueChange(
    action: "create" | "update" | "delete",
    layerId: number,
    data: OfflineChange["data"],
    featureId?: number,
  ): Promise<void> {
    const change: Omit<OfflineChange, "synced"> = {
      id: `${action}_${layerId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action,
      layer_id: layerId,
      feature_id: featureId,
      data,
      timestamp: new Date().toISOString(),
    };

    await offlineDB.addChange(change);
  }

  /**
   * Queue feature creation
   */
  async queueCreateFeature(
    layerId: number,
    geometry: Record<string, unknown>,
    properties: Record<string, unknown>,
  ): Promise<void> {
    await this.queueChange("create", layerId, { geometry, properties });
  }

  /**
   * Queue feature update
   */
  async queueUpdateFeature(
    layerId: number,
    featureId: number,
    geometry?: Record<string, unknown>,
    properties?: Record<string, unknown>,
  ): Promise<void> {
    await this.queueChange(
      "update",
      layerId,
      { geometry, properties },
      featureId,
    );
  }

  /**
   * Queue feature deletion
   */
  async queueDeleteFeature(layerId: number, featureId: number): Promise<void> {
    await this.queueChange("delete", layerId, {}, featureId);
  }

  /**
   * Sync pending changes with server
   */
  async syncChanges(): Promise<void> {
    if (this.isOffline()) {
      console.log("Cannot sync - offline");
      return;
    }

    const changes = await offlineDB.getPendingChanges();
    if (changes.length === 0) return;

    try {
      const { data } = await apiClient.post("/offline/sync", {
        changes: changes.map((c) => ({
          action: c.action,
          layer_id: c.layer_id,
          feature_id: c.feature_id,
          data: c.data,
          offline_id: c.id,
        })),
      });

      // Mark successful changes as synced
      for (const result of data.results) {
        if (result.success) {
          await offlineDB.markChangeSynced(result.offline_id);
        }
      }

      // Clear all synced changes
      await offlineDB.clearSyncedChanges();

      // Reload features for affected layers
      for (const change of changes) {
        window.dispatchEvent(
          new CustomEvent("layer-reload", {
            detail: { layerId: change.layer_id },
          }),
        );
      }

      return data;
    } catch (error) {
      console.error("Failed to sync changes:", error);
      throw error;
    }
  }

  /**
   * Get pending changes count
   */
  async getPendingChangesCount(): Promise<number> {
    const changes = await offlineDB.getPendingChanges();
    return changes.length;
  }

  /**
   * Check if layer is available offline
   */
  async isLayerAvailableOffline(layerId: number): Promise<boolean> {
    const layer = await offlineDB.getLayer(layerId);
    if (!layer) return false;
    return new Date(layer.expires_at) > new Date();
  }
}

export const offlineService = new OfflineService();
