import { useEffect, useRef } from "react";
import VectorLayer from "ol/layer/Vector";
import TileLayer from "ol/layer/Tile";
import VectorSource from "ol/source/Vector";
import TileWMS from "ol/source/TileWMS";
import XYZ from "ol/source/XYZ";
import GeoJSON from "ol/format/GeoJSON";
import type BaseLayer from "ol/layer/Base";
import type { Extent } from "ol/extent";
import { transformExtent } from "ol/proj";
import { useMapStore } from "@/stores/mapStore";
import { useLayerStore } from "@/stores/layerStore";
import { useFeatureStore } from "@/stores/featureStore";
import { useSelectionStore } from "@/stores/selectionStore";
import { getLayerStyle, createSelectionStyle } from "@/utils/style";
import type { Layer } from "@/types";

const geojsonFormat = new GeoJSON();

function createOlLayer(
  layer: Layer,
  loadFeaturesLazy: (
    id: number,
    bbox?: [number, number, number, number],
  ) => Promise<unknown>,
  isLazy: boolean,
): BaseLayer {
  if (layer.layer_type === "wms" && layer.source_url) {
    return new TileLayer({
      source: new TileWMS({
        url: layer.source_url,
        params: {
          LAYERS: layer.wms_layers || "",
          TILED: true,
        },
        serverType: "geoserver",
      }),
    });
  }

  if (layer.layer_type === "xyz" && layer.source_url) {
    return new TileLayer({
      source: new XYZ({
        url: layer.source_url,
      }),
    });
  }

  // Default: vector layer with lazy loading support
  const source = new VectorSource();
  const olLayer = new VectorLayer({
    source,
    style: getLayerStyle(layer.style),
  });

  // Store load function on layer for later use
  olLayer.set("loadFeatures", (bbox?: [number, number, number, number]) => {
    loadFeaturesLazy(layer.id, bbox).then((geojson) => {
      const fc = geojson as { features: unknown[] } | null;
      if (fc && fc.features.length > 0) {
        const features = geojsonFormat.readFeatures(fc, {
          featureProjection: "EPSG:3857",
          dataProjection: "EPSG:4326",
        });
        source.clear();
        source.addFeatures(features);
      }
    });
  });

  // Mark as not loaded yet
  olLayer.set("featuresLoaded", false);

  // If not lazy, load immediately
  if (!isLazy) {
    loadFeaturesLazy(layer.id).then((geojson) => {
      const fc = geojson as { features: unknown[] } | null;
      if (fc && fc.features.length > 0) {
        const features = geojsonFormat.readFeatures(fc, {
          featureProjection: "EPSG:3857",
          dataProjection: "EPSG:4326",
        });
        source.addFeatures(features);
        olLayer.set("featuresLoaded", true);
      }
    });
  }

  return olLayer;
}

export function useLayerSync() {
  const { map } = useMapStore();
  const { layers } = useLayerStore();
  const { loadFeaturesLazy } = useFeatureStore();
  const { selectedFeatureIds } = useSelectionStore();
  // Store all OL layers, but only expose VectorLayers to hooks
  const allLayersRef = useRef<Map<number, BaseLayer>>(new Map());
  const olLayersRef = useRef<Map<number, VectorLayer>>(new Map());
  const visibleLayersRef = useRef<Set<number>>(new Set());

  // Main effect: sync layers with map
  useEffect(() => {
    if (!map) return;

    const currentIds = new Set(layers.map((l) => l.id));
    const allLayers = allLayersRef.current;
    const vectorLayers = olLayersRef.current;

    // Remove OL layers that no longer exist in state
    for (const [id, olLayer] of allLayers) {
      if (!currentIds.has(id)) {
        map.removeLayer(olLayer);
        allLayers.delete(id);
        vectorLayers.delete(id);
        visibleLayersRef.current.delete(id);
      }
    }

    // Add or update OL layers (skip group layers — they're just containers)
    for (const layer of layers) {
      if (layer.layer_type === "group") continue;
      let olLayer = allLayers.get(layer.id);

      if (!olLayer) {
        // Create new layer with lazy loading enabled
        olLayer = createOlLayer(layer, loadFeaturesLazy, true);
        olLayer.set("layerId", layer.id);
        olLayer.setVisible(layer.visible);
        allLayers.set(layer.id, olLayer);
        map.addLayer(olLayer);

        // Track vector layers separately for drawing/selection hooks
        if (olLayer instanceof VectorLayer) {
          vectorLayers.set(layer.id, olLayer);
        }

        // Load features immediately if layer is visible
        if (layer.visible) {
          const loadFn = olLayer.get("loadFeatures") as
            | ((bbox?: [number, number, number, number]) => void)
            | undefined;

          if (loadFn) {
            const extent = map.getView().calculateExtent(map.getSize());
            const bbox = transformExtent(
              extent,
              "EPSG:3857",
              "EPSG:4326",
            ) as Extent;
            loadFn([bbox[0], bbox[1], bbox[2], bbox[3]]);
            olLayer.set("featuresLoaded", true);
          }
          visibleLayersRef.current.add(layer.id);
        }
      } else {
        // Existing layer - sync visibility
        const wasVisible = olLayer.getVisible();
        olLayer.setVisible(layer.visible);

        // Handle lazy loading when layer becomes visible
        if (layer.visible && !wasVisible && olLayer instanceof VectorLayer) {
          const isLoaded = olLayer.get("featuresLoaded");
          const loadFn = olLayer.get("loadFeatures") as
            | ((bbox?: [number, number, number, number]) => void)
            | undefined;

          if (!isLoaded && loadFn) {
            // Get current viewport extent and load features
            const extent = map.getView().calculateExtent(map.getSize());
            const bbox = transformExtent(
              extent,
              "EPSG:3857",
              "EPSG:4326",
            ) as Extent;
            loadFn([bbox[0], bbox[1], bbox[2], bbox[3]]);
            olLayer.set("featuresLoaded", true);
          }
          visibleLayersRef.current.add(layer.id);
        } else if (!layer.visible) {
          visibleLayersRef.current.delete(layer.id);
        }
      }

      // Sync style for vector layers with selection highlighting
      if (olLayer instanceof VectorLayer) {
        const selectionStyle = createSelectionStyle(layer.style, (id) =>
          selectedFeatureIds.has(id),
        );
        olLayer.setStyle(selectionStyle);
      }

      // Sync opacity for tile layers
      if (olLayer instanceof TileLayer && layer.style?.opacity !== undefined) {
        olLayer.setOpacity(layer.style.opacity);
      }
    }
  }, [map, layers, loadFeaturesLazy, selectedFeatureIds]);

  // Handle map move events for lazy loading (reload features when viewport changes)
  useEffect(() => {
    if (!map) return;

    let timeoutId: ReturnType<typeof setTimeout>;

    const handleMoveEnd = () => {
      // Debounce to avoid too many requests
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const extent = map.getView().calculateExtent(map.getSize());
        const bbox = transformExtent(
          extent,
          "EPSG:3857",
          "EPSG:4326",
        ) as Extent;

        // Reload features for visible vector layers
        visibleLayersRef.current.forEach((layerId) => {
          const olLayer = olLayersRef.current.get(layerId);
          if (!olLayer) return;

          const loadFn = olLayer.get("loadFeatures") as
            | ((bbox?: [number, number, number, number]) => void)
            | undefined;
          if (loadFn) {
            loadFn([bbox[0], bbox[1], bbox[2], bbox[3]]);
          }
        });
      }, 500); // 500ms debounce
    };

    map.on("moveend", handleMoveEnd);

    return () => {
      map.un("moveend", handleMoveEnd);
      clearTimeout(timeoutId);
    };
  }, [map]);

  // Handle layer-reload events (vector layers only)
  useEffect(() => {
    const handler = (e: Event) => {
      const layerId = (e as CustomEvent).detail?.layerId as number;
      if (!layerId) return;
      const olLayer = olLayersRef.current.get(layerId);
      if (!olLayer) return;
      const loadFn = olLayer.get("loadFeatures") as
        | ((bbox?: [number, number, number, number]) => void)
        | undefined;
      if (!loadFn) return;

      // Get current viewport extent
      if (map) {
        const extent = map.getView().calculateExtent(map.getSize());
        const bbox = transformExtent(
          extent,
          "EPSG:3857",
          "EPSG:4326",
        ) as Extent;
        loadFn([bbox[0], bbox[1], bbox[2], bbox[3]]);
      } else {
        loadFn();
      }
    };
    window.addEventListener("layer-reload", handler);
    return () => window.removeEventListener("layer-reload", handler);
  }, [loadFeaturesLazy, map]);

  return olLayersRef;
}
