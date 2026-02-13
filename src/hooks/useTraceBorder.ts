import { useEffect, useRef, useCallback } from "react";
import Draw from "ol/interaction/Draw";
import type VectorLayer from "ol/layer/Vector";
import type { Feature, Polygon, LineString } from "geojson";
import type { Polygon as OlPolygon } from "ol/geom";
import * as turf from "@turf/turf";
import GeoJSON from "ol/format/GeoJSON";
import { useMapStore } from "@/stores/mapStore";
import { useFeatureStore } from "@/stores/featureStore";
import { useLayerStore } from "@/stores/layerStore";

const geojsonFormat = new GeoJSON();

export function useTraceBorder(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore();
  const { drawMode, setDrawMode } = useFeatureStore();
  const { activeLayerId } = useLayerStore();
  const drawRef = useRef<Draw | null>(null);

  // Find the closest point on any polygon boundary to the given coordinate
  const findClosestPointOnBoundary = useCallback(
    (coord: number[]): number[] | null => {
      if (!olLayersRef.current) return null;

      let closestPoint: number[] | null = null;
      let minDistance = Infinity;

      const targetPoint = turf.point([coord[0], coord[1]]);

      olLayersRef.current.forEach((olLayer) => {
        const source = olLayer.getSource();
        if (!source) return;

        source.getFeatures().forEach((f) => {
          const geomType = f.getGeometry()?.getType();
          if (geomType !== "Polygon" && geomType !== "MultiPolygon") return;

          try {
            const str = geojsonFormat.writeFeature(f, {
              featureProjection: "EPSG:3857",
              dataProjection: "EPSG:4326",
            });
            const feature = JSON.parse(str) as Feature<Polygon>;

            // Get polygon boundary as line
            const boundary = turf.polygonToLine(feature);
            if (boundary.type !== "Feature") return;

            // Find nearest point on this boundary
            const nearest = turf.nearestPointOnLine(
              boundary as Feature<LineString>,
              targetPoint,
            );

            if (nearest.properties.dist !== undefined) {
              // Convert distance from degrees to approximate meters for comparison
              const distMeters = nearest.properties.dist * 111000;
              if (distMeters < minDistance && distMeters < 50) {
                // Within 50 meters
                minDistance = distMeters;
                closestPoint = nearest.geometry.coordinates;
              }
            }
          } catch (e) {
            // Skip
          }
        });
      });

      return closestPoint;
    },
    [olLayersRef],
  );

  useEffect(() => {
    if (!map || drawMode !== "traceborder" || !activeLayerId) return;

    const olLayer = olLayersRef.current?.get(activeLayerId);
    if (!olLayer) return;

    const source = olLayer.getSource();
    if (!source) return;

    // Create draw interaction for polygons
    const draw = new Draw({
      source,
      type: "Polygon",
    });

    // When drawing starts, add snap behavior
    draw.on("drawstart", (evt) => {
      const sketch = evt.feature;
      const geom = sketch.getGeometry() as OlPolygon | undefined;
      if (!geom) return;

      // Listen to geometry changes
      const listener = () => {
        const coords = geom.getCoordinates();
        const lastRing = coords[coords.length - 1];

        if (lastRing && lastRing.length > 0) {
          const lastPoint = lastRing[lastRing.length - 1];

          // Find closest point on boundary
          const snapped = findClosestPointOnBoundary(lastPoint);

          if (snapped) {
            // Replace last point with snapped point
            lastRing[lastRing.length - 1] = snapped;
            geom.setCoordinates(coords);
          }
        }
      };

      geom.on("change", listener);

      // Store listener for cleanup
      (sketch as unknown as Record<string, () => void>).changeListener =
        listener;
    });

    draw.on("drawend", (evt) => {
      // Remove listener
      const sketch = evt.feature;
      const geom = sketch.getGeometry() as OlPolygon | undefined;
      const listener = (sketch as unknown as Record<string, () => void>)
        .changeListener;
      if (geom && listener) {
        geom.un("change", listener);
      }
      setDrawMode("none");
    });

    map.addInteraction(draw);
    drawRef.current = draw;

    return () => {
      if (drawRef.current) {
        map.removeInteraction(drawRef.current);
        drawRef.current = null;
      }
    };
  }, [
    map,
    drawMode,
    activeLayerId,
    olLayersRef,
    setDrawMode,
    findClosestPointOnBoundary,
  ]);
}
