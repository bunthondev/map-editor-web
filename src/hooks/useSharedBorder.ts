import { useEffect, useRef, useCallback } from "react";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import GeoJSON from "ol/format/GeoJSON";
import { Style, Stroke, Fill } from "ol/style";
import * as turf from "@turf/turf";
import type { Feature, Polygon } from "geojson";
import { useMapStore } from "@/stores/mapStore";
import { useSelectionStore } from "@/stores/selectionStore";

const geojsonFormat = new GeoJSON();

const sharedBorderHighlightStyle = new Style({
  stroke: new Stroke({
    color: "#ef4444",
    width: 4,
    lineDash: [5, 5],
  }),
  fill: new Fill({ color: "rgba(239, 68, 68, 0.2)" }),
});

export function useSharedBorder(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore();
  const { selectedFeatureIds } = useSelectionStore();
  const previewLayerRef = useRef<VectorLayer | null>(null);
  const previewSourceRef = useRef<VectorSource | null>(null);
  const isActiveRef = useRef(false);

  // Create preview layer for shared borders
  useEffect(() => {
    if (!map) return;

    const source = new VectorSource();
    const layer = new VectorLayer({
      source,
      style: sharedBorderHighlightStyle,
      zIndex: 1000,
    });
    layer.setZIndex(999);
    map.addLayer(layer);
    previewLayerRef.current = layer;
    previewSourceRef.current = source;

    return () => {
      map.removeLayer(layer);
      previewLayerRef.current = null;
      previewSourceRef.current = null;
    };
  }, [map]);

  const findSharedBorders = useCallback(() => {
    const source = previewSourceRef.current;
    if (!source) return;
    source.clear();

    if (!isActiveRef.current || selectedFeatureIds.size === 0) return;

    const selectedIds = Array.from(selectedFeatureIds);
    const sharedBorderFeatures: Array<{
      feature: Feature;
      layerId: number;
    }> = [];

    // Get all features from all layers
    olLayersRef.current?.forEach((olLayer, layerId) => {
      const layerSource = olLayer.getSource();
      if (!layerSource) return;

      // Find selected features in this layer
      const layerSelectedFeatures: Feature[] = [];
      layerSource.getFeatures().forEach((f) => {
        const id = f.get("_id") as number;
        if (selectedIds.includes(id)) {
          const str = geojsonFormat.writeFeature(f, {
            featureProjection: "EPSG:3857",
            dataProjection: "EPSG:4326",
          });
          layerSelectedFeatures.push(JSON.parse(str));
        }
      });

      // For each selected feature, find neighbors that share borders
      layerSelectedFeatures.forEach((selectedFeature) => {
        layerSource.getFeatures().forEach((f) => {
          const id = f.get("_id") as number;
          // Skip if its the same feature or already selected
          if (selectedIds.includes(id)) return;

          const str = geojsonFormat.writeFeature(f, {
            featureProjection: "EPSG:3857",
            dataProjection: "EPSG:4326",
          });
          const candidateFeature = JSON.parse(str) as Feature;

          // Check if they share a border using turf
          try {
            // Check if boundaries intersect (share border)
            const intersection = turf.lineIntersect(
              turf.polygonToLine(selectedFeature as Feature<Polygon>),
              turf.polygonToLine(candidateFeature as Feature<Polygon>),
            );

            if (intersection.features.length > 0) {
              // They share at least one point on the border
              sharedBorderFeatures.push({
                feature: candidateFeature,
                layerId,
              });
            }
          } catch (e) {
            // Features might not be polygons
          }
        });
      });
    });

    // Add shared border features to preview layer
    sharedBorderFeatures.forEach(({ feature }) => {
      const olFeatures = geojsonFormat.readFeatures(JSON.stringify(feature), {
        featureProjection: "EPSG:3857",
        dataProjection: "EPSG:4326",
      });
      olFeatures.forEach((of) => source.addFeature(of));
    });
  }, [selectedFeatureIds, olLayersRef]);

  const clearPreview = useCallback(() => {
    previewSourceRef.current?.clear();
  }, []);

  // Listen for shared-border mode toggle
  useEffect(() => {
    const handleMode = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode: boolean }>;
      isActiveRef.current = customEvent.detail?.mode ?? false;

      if (isActiveRef.current) {
        findSharedBorders();
      } else {
        clearPreview();
      }
    };

    const handleClear = () => {
      isActiveRef.current = false;
      clearPreview();
    };

    window.addEventListener("shared-border-mode", handleMode);
    window.addEventListener("shared-border-clear", handleClear);

    return () => {
      window.removeEventListener("shared-border-mode", handleMode);
      window.removeEventListener("shared-border-clear", handleClear);
    };
  }, [findSharedBorders, clearPreview]);

  // Update when selection changes
  useEffect(() => {
    if (isActiveRef.current) {
      findSharedBorders();
    }
  }, [selectedFeatureIds, findSharedBorders]);
}
