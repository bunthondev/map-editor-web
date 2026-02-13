import { useEffect, useRef, useCallback } from "react";
import Snap from "ol/interaction/Snap";
import VectorSource from "ol/source/Vector";
import type VectorLayer from "ol/layer/Vector";
import type { Feature, Polygon, LineString } from "geojson";
import * as turf from "@turf/turf";
import GeoJSON from "ol/format/GeoJSON";
import { useMapStore } from "@/stores/mapStore";
import { useFeatureStore } from "@/stores/featureStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useSelectionStore } from "@/stores/selectionStore";

const geojsonFormat = new GeoJSON();

// Extract all polygon boundaries from a layer
function extractPolygonBoundaries(
  olLayer: VectorLayer,
  excludeFeatureIds: number[] = [],
): Feature<LineString>[] {
  const boundaries: Feature<LineString>[] = [];
  const source = olLayer.getSource();
  if (!source) return boundaries;

  source.getFeatures().forEach((f) => {
    const id = f.get("_id") as number;
    if (excludeFeatureIds.includes(id)) return;

    const geomType = f.getGeometry()?.getType();
    if (geomType !== "Polygon" && geomType !== "MultiPolygon") return;

    try {
      const str = geojsonFormat.writeFeature(f, {
        featureProjection: "EPSG:3857",
        dataProjection: "EPSG:4326",
      });
      const feature = JSON.parse(str) as Feature<Polygon>;

      // Convert polygon to line
      const line = turf.polygonToLine(feature);
      if (line.type === "Feature") {
        boundaries.push(line as Feature<LineString>);
      }
    } catch (e) {
      // Skip features that fail conversion
    }
  });

  return boundaries;
}

export function useSnapEnhanced(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore();
  const { drawMode } = useFeatureStore();
  const { snapToSharedBorders, snapTolerance, snapToVertices, snapToEdges } =
    useSettingsStore();
  const { selectedFeatureIds } = useSelectionStore();
  const snapsRef = useRef<Snap[]>([]);
  const sharedBorderSourceRef = useRef<VectorSource | null>(null);
  const isActiveRef = useRef(false);

  // Build snap source from all polygon boundaries
  const buildSnapSource = useCallback(() => {
    if (!snapToSharedBorders || !olLayersRef.current) return null;

    const snapSource = new VectorSource();
    const selectedIds = Array.from(selectedFeatureIds);

    olLayersRef.current.forEach((olLayer) => {
      // Get all polygon boundaries except currently selected ones
      const boundaries = extractPolygonBoundaries(olLayer, selectedIds);

      boundaries.forEach((boundary) => {
        try {
          const olFeatures = geojsonFormat.readFeatures(
            JSON.stringify(boundary),
            {
              featureProjection: "EPSG:3857",
              dataProjection: "EPSG:4326",
            },
          );
          olFeatures.forEach((f) => snapSource.addFeature(f));
        } catch (e) {
          console.error("Failed to add boundary:", e);
        }
      });
    });

    return snapSource.getFeatures().length > 0 ? snapSource : null;
  }, [snapToSharedBorders, olLayersRef, selectedFeatureIds]);

  useEffect(() => {
    if (!map) return;

    // Clean up existing snaps
    const cleanup = () => {
      snapsRef.current.forEach((snap) => map.removeInteraction(snap));
      snapsRef.current = [];
      if (sharedBorderSourceRef.current) {
        sharedBorderSourceRef.current.clear();
        sharedBorderSourceRef.current = null;
      }
      isActiveRef.current = false;
    };

    cleanup();

    // Enable snap when:
    // 1. Drawing (drawMode !== 'none')
    // 2. OR Modifying (drawMode === 'none' but has selected features)
    const isDrawing = drawMode !== "none";
    const isModifying = drawMode === "none" && selectedFeatureIds.size > 0;

    if (!isDrawing && !isModifying) return;

    isActiveRef.current = true;
    const newSnaps: Snap[] = [];

    // 1. Add regular snap to layer features (vertices and edges)
    if (snapToVertices || snapToEdges) {
      olLayersRef.current?.forEach((olLayer) => {
        const source = olLayer.getSource();
        if (!source) return;

        const snap = new Snap({
          source,
          pixelTolerance: snapTolerance,
          edge: snapToEdges,
          vertex: snapToVertices,
        });
        map.addInteraction(snap);
        newSnaps.push(snap);
      });
    }

    // 2. Add shared border snap (prioritized - added last)
    if (snapToSharedBorders) {
      const borderSource = buildSnapSource();

      if (borderSource) {
        const borderSnap = new Snap({
          source: borderSource,
          pixelTolerance: snapTolerance,
          edge: true, // Always snap to edges for borders
          vertex: true,
        });
        map.addInteraction(borderSnap);
        newSnaps.push(borderSnap);
        sharedBorderSourceRef.current = borderSource;

        console.log(
          `[Snap] Added ${borderSource.getFeatures().length} border lines for snapping`,
        );
      }
    }

    snapsRef.current = newSnaps;

    return cleanup;
  }, [
    map,
    drawMode,
    olLayersRef,
    snapToSharedBorders,
    snapTolerance,
    snapToVertices,
    snapToEdges,
    buildSnapSource,
  ]);

  // Log when snap is active
  useEffect(() => {
    if (isActiveRef.current && snapToSharedBorders) {
      console.log("[Snap] Border snapping is active");
    }
  }, [drawMode, snapToSharedBorders]);
}
