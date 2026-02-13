import { useEffect, useRef, useCallback } from "react";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import GeoJSON from "ol/format/GeoJSON";
import { Style, Stroke, Fill } from "ol/style";
import * as turf from "@turf/turf";
import type { Feature, Polygon, LineString } from "geojson";
import { useMapStore } from "@/stores/mapStore";
import { useFeatureStore } from "@/stores/featureStore";
import { useSelectionStore } from "@/stores/selectionStore";
import { useLayerStore } from "@/stores/layerStore";

const geojsonFormat = new GeoJSON();

// Preview style for the cut area
const cutPreviewStyle = new Style({
  stroke: new Stroke({ color: "#ef4444", width: 2, lineDash: [6, 4] }),
  fill: new Fill({ color: "rgba(239, 68, 68, 0.2)" }),
});

// Preview style for the road buffer
const roadBufferStyle = new Style({
  stroke: new Stroke({ color: "#f59e0b", width: 3 }),
  fill: new Fill({ color: "rgba(245, 158, 11, 0.3)" }),
});

export function useBufferCut(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore();
  const { updateFeature } = useFeatureStore();
  const { selectedFeatureIds, deselectAll } = useSelectionStore();
  const { activeLayerId } = useLayerStore();

  const roadBufferLayerRef = useRef<VectorLayer | null>(null);
  const roadBufferSourceRef = useRef<VectorSource | null>(null);
  const cutPreviewLayerRef = useRef<VectorLayer | null>(null);
  const cutPreviewSourceRef = useRef<VectorSource | null>(null);

  // Ensure preview layers exist
  useEffect(() => {
    if (!map) return;

    // Road buffer preview layer
    const roadSource = new VectorSource();
    const roadLayer = new VectorLayer({
      source: roadSource,
      style: roadBufferStyle,
    });
    roadLayer.setZIndex(998);
    map.addLayer(roadLayer);
    roadBufferLayerRef.current = roadLayer;
    roadBufferSourceRef.current = roadSource;

    // Cut preview layer
    const cutSource = new VectorSource();
    const cutLayer = new VectorLayer({
      source: cutSource,
      style: cutPreviewStyle,
    });
    cutLayer.setZIndex(999);
    map.addLayer(cutLayer);
    cutPreviewLayerRef.current = cutLayer;
    cutPreviewSourceRef.current = cutSource;

    return () => {
      map.removeLayer(roadLayer);
      map.removeLayer(cutLayer);
      roadBufferLayerRef.current = null;
      cutPreviewLayerRef.current = null;
      roadBufferSourceRef.current = null;
      cutPreviewSourceRef.current = null;
    };
  }, [map]);

  // Find selected line (road) and polygons (land)
  const findSelectedFeatures = useCallback(() => {
    const lines: Array<{ feature: Feature<LineString>; id: number }> = [];
    const polygons: Array<{
      feature: Feature<Polygon>;
      id: number;
      layerId: number;
    }> = [];

    olLayersRef.current?.forEach((olLayer, layerId) => {
      const source = olLayer.getSource();
      if (!source) return;

      selectedFeatureIds.forEach((id) => {
        const f = source.getFeatures().find((feat) => feat.get("_id") === id);
        if (!f) return;

        const str = geojsonFormat.writeFeature(f, {
          featureProjection: "EPSG:3857",
          dataProjection: "EPSG:4326",
        });
        const geojson = JSON.parse(str);

        if (
          geojson.geometry.type === "LineString" ||
          geojson.geometry.type === "MultiLineString"
        ) {
          lines.push({ feature: geojson, id });
        } else if (
          geojson.geometry.type === "Polygon" ||
          geojson.geometry.type === "MultiPolygon"
        ) {
          polygons.push({ feature: geojson, id, layerId });
        }
      });
    });

    return { lines, polygons };
  }, [selectedFeatureIds, olLayersRef]);

  // Update preview
  const updatePreview = useCallback(
    (distance: number) => {
      const roadSource = roadBufferSourceRef.current;
      const cutSource = cutPreviewSourceRef.current;
      if (!roadSource || !cutSource) return;

      roadSource.clear();
      cutSource.clear();

      const { lines, polygons } = findSelectedFeatures();

      if (lines.length === 0 || polygons.length === 0) return;

      // Buffer all selected lines
      lines.forEach(({ feature }) => {
        try {
          const buffered = turf.buffer(feature, distance, {
            units: "meters",
          });

          if (buffered) {
            const str = JSON.stringify(buffered);
            const olFeatures = geojsonFormat.readFeatures(str, {
              featureProjection: "EPSG:3857",
              dataProjection: "EPSG:4326",
            });
            olFeatures.forEach((f) => roadSource.addFeature(f));

            // Calculate cut preview for each polygon
            polygons.forEach(({ feature: poly }) => {
              try {
                const difference = turf.difference(
                  turf.featureCollection([poly, buffered as Feature<Polygon>]),
                );
                if (difference) {
                  const diffStr = JSON.stringify(difference);
                  const diffOlFeatures = geojsonFormat.readFeatures(diffStr, {
                    featureProjection: "EPSG:3857",
                    dataProjection: "EPSG:4326",
                  });
                  diffOlFeatures.forEach((f) => cutSource.addFeature(f));
                }
              } catch (e) {
                console.error("Error calculating difference:", e);
              }
            });
          }
        } catch (e) {
          console.error("Error buffering line:", e);
        }
      });
    },
    [findSelectedFeatures],
  );

  const clearPreview = useCallback(() => {
    roadBufferSourceRef.current?.clear();
    cutPreviewSourceRef.current?.clear();
  }, []);

  // Apply buffer cut
  const applyBufferCut = useCallback(
    async (distance: number) => {
      if (selectedFeatureIds.size === 0 || !olLayersRef.current) return;

      const { lines, polygons } = findSelectedFeatures();

      if (lines.length === 0 || polygons.length === 0) {
        alert("Please select at least one line (road) and one polygon (land)");
        return;
      }

      // Buffer all selected lines
      let combinedBuffer: Feature<Polygon> | null = null;

      lines.forEach(({ feature }) => {
        try {
          const buffered = turf.buffer(feature, distance, {
            units: "meters",
          });

          if (buffered) {
            if (!combinedBuffer) {
              combinedBuffer = buffered as Feature<Polygon>;
            } else {
              // Union multiple buffers
              const union = turf.union(
                turf.featureCollection([
                  combinedBuffer,
                  buffered as Feature<Polygon>,
                ]),
              );
              if (union) {
                combinedBuffer = union as Feature<Polygon>;
              }
            }
          }
        } catch (e) {
          console.error("Error buffering line:", e);
        }
      });

      if (!combinedBuffer) {
        alert("Failed to create buffer");
        return;
      }

      // Cut each polygon
      for (const { feature: poly, id, layerId } of polygons) {
        try {
          const difference = turf.difference(
            turf.featureCollection([poly, combinedBuffer]),
          );

          if (difference) {
            // Update the feature with new geometry
            await updateFeature(id, {
              geometry: difference.geometry as unknown as Record<
                string,
                unknown
              >,
            });

            // Update the layer
            const olLayer = olLayersRef.current?.get(layerId);
            if (olLayer) {
              const source = olLayer.getSource();
              if (source) {
                // Refresh the feature
                window.dispatchEvent(
                  new CustomEvent("layer-reload", { detail: { layerId } }),
                );
              }
            }
          }
        } catch (e) {
          console.error("Error cutting polygon:", e);
        }
      }

      clearPreview();
      deselectAll();
    },
    [
      selectedFeatureIds,
      olLayersRef,
      updateFeature,
      deselectAll,
      clearPreview,
      findSelectedFeatures,
    ],
  );

  // Listen for custom events from Toolbar
  useEffect(() => {
    const onPreview = (e: Event) => {
      const dist = (e as CustomEvent).detail?.distance;
      if (typeof dist === "number") updatePreview(dist);
    };
    const onClear = () => clearPreview();
    const onApply = (e: Event) => {
      const dist = (e as CustomEvent).detail?.distance;
      if (typeof dist === "number") applyBufferCut(dist);
    };

    window.addEventListener("buffer-cut-preview", onPreview);
    window.addEventListener("buffer-cut-clear", onClear);
    window.addEventListener("buffer-cut-apply", onApply);
    return () => {
      window.removeEventListener("buffer-cut-preview", onPreview);
      window.removeEventListener("buffer-cut-clear", onClear);
      window.removeEventListener("buffer-cut-apply", onApply);
    };
  }, [updatePreview, clearPreview, applyBufferCut]);
}
