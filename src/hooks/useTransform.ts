import { useEffect, useRef, useCallback } from "react";
import GeoJSON from "ol/format/GeoJSON";
import type OlFeature from "ol/Feature";
import type VectorLayer from "ol/layer/Vector";
import type { Geometry } from "ol/geom";
import { getCenter } from "ol/extent";
import { useMapStore } from "@/stores/mapStore";
import { useSelectionStore } from "@/stores/selectionStore";
import { useFeatureStore } from "@/stores/featureStore";

const geojsonFormat = new GeoJSON();

type TransformMode = "rotate" | "scale" | null;

export function useTransform(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore();
  const { selectedFeatureIds } = useSelectionStore();
  const { updateFeature } = useFeatureStore();
  const modeRef = useRef<TransformMode>(null);
  const startAngleRef = useRef(0);
  const startPosRef = useRef<[number, number] | null>(null);
  const centerRef = useRef<[number, number]>([0, 0]);
  const origGeometriesRef = useRef<Map<number, Geometry>>(new Map());
  const draggingRef = useRef(false);
  const isTransformingRef = useRef(false);

  const getSelectedFeatures = useCallback((): OlFeature[] => {
    const features: OlFeature[] = [];
    olLayersRef.current?.forEach((olLayer) => {
      const source = olLayer.getSource();
      source?.getFeatures().forEach((f) => {
        if (selectedFeatureIds.has(f.get("_id") as number)) {
          features.push(f);
        }
      });
    });
    return features;
  }, [olLayersRef, selectedFeatureIds]);

  // Store original geometries when transform starts
  const storeOriginalGeometries = useCallback(() => {
    origGeometriesRef.current.clear();
    const features = getSelectedFeatures();
    features.forEach((f) => {
      const id = f.get("_id") as number;
      origGeometriesRef.current.set(id, f.getGeometry()!.clone());
    });
  }, [getSelectedFeatures]);

  // Revert to original geometries
  const revertToOriginal = useCallback(() => {
    const features = getSelectedFeatures();
    origGeometriesRef.current.forEach((origGeom, id) => {
      const f = features.find((ft) => ft.get("_id") === id);
      if (f) {
        f.setGeometry(origGeom.clone());
      }
    });
    origGeometriesRef.current.clear();
  }, [getSelectedFeatures]);

  // Save transformed geometries to backend
  const saveTransform = useCallback(() => {
    const features = getSelectedFeatures();
    features.forEach((f) => {
      const id = f.get("_id") as number;
      if (!id) return;
      const geojsonStr = geojsonFormat.writeFeature(f, {
        featureProjection: "EPSG:3857",
        dataProjection: "EPSG:4326",
      });
      const geojsonObj = JSON.parse(geojsonStr);
      updateFeature(id, { geometry: geojsonObj.geometry });
    });
    origGeometriesRef.current.clear();
    isTransformingRef.current = false;
  }, [getSelectedFeatures, updateFeature]);

  // Cancel transform and revert
  const cancelTransform = useCallback(() => {
    revertToOriginal();
    isTransformingRef.current = false;
    modeRef.current = null;
    // Clear transform mode in UI
    window.dispatchEvent(new Event("transform-clear"));
  }, [revertToOriginal]);

  useEffect(() => {
    const handleTransform = (e: Event) => {
      const detail = (e as CustomEvent).detail as { mode: "rotate" | "scale" };
      modeRef.current = detail.mode;
      if (detail.mode) {
        isTransformingRef.current = true;
        storeOriginalGeometries();
      }
    };

    const handleTransformClear = () => {
      if (isTransformingRef.current) {
        // If clearing while transforming, revert first
        cancelTransform();
      }
      modeRef.current = null;
    };

    window.addEventListener("transform-mode", handleTransform);
    window.addEventListener("transform-clear", handleTransformClear);

    // Keyboard handler for Enter (save) and ESC (cancel)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTransformingRef.current) return;

      if (e.key === "Enter") {
        e.preventDefault();
        saveTransform();
        // Clear transform mode after saving
        modeRef.current = null;
        window.dispatchEvent(new Event("transform-clear"));
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancelTransform();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("transform-mode", handleTransform);
      window.removeEventListener("transform-clear", handleTransformClear);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [storeOriginalGeometries, saveTransform, cancelTransform]);

  useEffect(() => {
    if (!map) return;

    const onPointerDown = (
      e: import("ol/MapBrowserEvent").default<PointerEvent>,
    ) => {
      if (!modeRef.current || selectedFeatureIds.size === 0) return;

      const features = getSelectedFeatures();
      if (features.length === 0) return;

      // Calculate combined center
      const allCoords = features.map((f) =>
        getCenter(f.getGeometry()!.getExtent()),
      );
      const cx = allCoords.reduce((s, c) => s + c[0], 0) / allCoords.length;
      const cy = allCoords.reduce((s, c) => s + c[1], 0) / allCoords.length;
      centerRef.current = [cx, cy];

      const pixel = e.coordinate;
      startPosRef.current = [pixel[0], pixel[1]];
      startAngleRef.current = Math.atan2(pixel[1] - cy, pixel[0] - cx);

      draggingRef.current = true;
      return true;
    };

    const onPointerDrag = (
      e: import("ol/MapBrowserEvent").default<PointerEvent>,
    ) => {
      if (!draggingRef.current || !modeRef.current || !startPosRef.current)
        return;

      const coord = e.coordinate;
      const [cx, cy] = centerRef.current;

      if (modeRef.current === "rotate") {
        const currentAngle = Math.atan2(coord[1] - cy, coord[0] - cx);
        const deltaAngle = currentAngle - startAngleRef.current;

        origGeometriesRef.current.forEach((origGeom, id) => {
          const features = getSelectedFeatures();
          const f = features.find((ft) => ft.get("_id") === id);
          if (!f) return;
          const newGeom = origGeom.clone();
          newGeom.rotate(-deltaAngle, centerRef.current);
          f.setGeometry(newGeom);
        });
      } else if (modeRef.current === "scale") {
        const startDist = Math.sqrt(
          (startPosRef.current[0] - cx) ** 2 +
            (startPosRef.current[1] - cy) ** 2,
        );
        const currentDist = Math.sqrt(
          (coord[0] - cx) ** 2 + (coord[1] - cy) ** 2,
        );
        const scaleFactor = startDist > 0 ? currentDist / startDist : 1;

        origGeometriesRef.current.forEach((origGeom, id) => {
          const features = getSelectedFeatures();
          const f = features.find((ft) => ft.get("_id") === id);
          if (!f) return;
          const newGeom = origGeom.clone();
          newGeom.scale(scaleFactor, scaleFactor, centerRef.current);
          f.setGeometry(newGeom);
        });
      }
    };

    const onPointerUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      // Note: We don't save here anymore - wait for Enter key
    };

    // OL emits these events but TS defs don't declare them
    const m = map as unknown as {
      on: (type: string, listener: (...args: unknown[]) => void) => void;
      un: (type: string, listener: (...args: unknown[]) => void) => void;
    };
    m.on("pointerdown", onPointerDown as never);
    m.on("pointerdrag", onPointerDrag as never);
    m.on("pointerup", onPointerUp as never);

    return () => {
      m.un("pointerdown", onPointerDown as never);
      m.un("pointerdrag", onPointerDrag as never);
      m.un("pointerup", onPointerUp as never);
    };
  }, [map, selectedFeatureIds, getSelectedFeatures]);
}
