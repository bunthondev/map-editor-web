import type { FeatureCollection } from "geojson";

interface OfflineLayer {
  id: number;
  name: string;
  layer_type: string;
  geometry_type: string;
  synced_at: string;
  expires_at: string;
  features: FeatureCollection;
}

interface OfflineChange {
  id: string;
  action: "create" | "update" | "delete";
  layer_id: number;
  feature_id?: number;
  data: {
    geometry?: Record<string, unknown>;
    properties?: Record<string, unknown>;
  };
  timestamp: string;
  synced: 0 | 1;
}

const DB_NAME = "arcgiskh_offline";
const DB_VERSION = 1;

class OfflineDatabase {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Store for offline layers
        if (!db.objectStoreNames.contains("layers")) {
          db.createObjectStore("layers", { keyPath: "id" });
        }

        // Store for pending changes
        if (!db.objectStoreNames.contains("changes")) {
          const changeStore = db.createObjectStore("changes", {
            keyPath: "id",
          });
          changeStore.createIndex("layer_id", "layer_id", { unique: false });
          changeStore.createIndex("synced", "synced", { unique: false });
        }
      };
    });
  }

  async saveLayer(layer: OfflineLayer): Promise<void> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["layers"], "readwrite");
      const store = transaction.objectStore("layers");
      const request = store.put(layer);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getLayer(id: number): Promise<OfflineLayer | null> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["layers"], "readonly");
      const store = transaction.objectStore("layers");
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async getAllLayers(): Promise<OfflineLayer[]> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["layers"], "readonly");
      const store = transaction.objectStore("layers");
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async deleteLayer(id: number): Promise<void> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["layers"], "readwrite");
      const store = transaction.objectStore("layers");
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async addChange(change: Omit<OfflineChange, "synced">): Promise<void> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["changes"], "readwrite");
      const store = transaction.objectStore("changes");
      const request = store.put({ ...change, synced: 0 });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getPendingChanges(): Promise<OfflineChange[]> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["changes"], "readonly");
      const store = transaction.objectStore("changes");
      const index = store.index("synced");
      const request = index.getAll(0);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async markChangeSynced(id: string): Promise<void> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["changes"], "readwrite");
      const store = transaction.objectStore("changes");
      const request = store.get(id);
      request.onsuccess = () => {
        const change = request.result;
        if (change) {
          change.synced = 1;
          store.put(change);
        }
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  async deleteChange(id: string): Promise<void> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["changes"], "readwrite");
      const store = transaction.objectStore("changes");
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clearSyncedChanges(): Promise<void> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["changes"], "readwrite");
      const store = transaction.objectStore("changes");
      const index = store.index("synced");
      const request = index.openCursor(1);

      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          store.delete(cursor.primaryKey);
          cursor.continue();
        } else {
          resolve();
        }
      };
      request.onerror = () => reject(request.error);
    });
  }
}

export const offlineDB = new OfflineDatabase();
export type { OfflineLayer, OfflineChange };
