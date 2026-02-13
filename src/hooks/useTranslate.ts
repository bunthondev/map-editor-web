import { useEffect, useRef, useCallback } from "react";
import Translate from "ol/interaction/Translate";
import Collection from "ol/Collection";
import GeoJSON from "ol/format/GeoJSON";
import type OlFeature from "ol/Feature";
import type VectorLayer from "ol/layer/Vector";
import type { Geometry } from "ol/geom";
import { useMapStore } from "@/stores/mapStore";
import { useSelectionStore } from "@/stores/selectionStore";
import { useFeatureStore } from "@/stores/featureStore";

const geojsonFormat = new GeoJSON();

export function useTranslate(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore();
  const { selectedFeatureIds } = useSelectionStore();
  const { updateFeature } = useFeatureStore();
  const translateRef = useRef<Translate | null>(null);
  const isActiveRef = useRef(false);
  const origGeometriesRef = useRef<Map<number, Geometry>>(new Map());
  const pendingChangesRef = useRef<Map<number, Geometry>>(new Map());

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

  // Store original geometries when translate starts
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
    pendingChangesRef.current.clear();
  }, [getSelectedFeatures]);

  // Save translated geometries to backend
  const saveTranslate = useCallback(() => {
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
    pendingChangesRef.current.clear();
    isActiveRef.current = false;
  }, [getSelectedFeatures, updateFeature]);

  // Cancel translate and revert
  const cancelTranslate = useCallback(() => {
    revertToOriginal();
    isActiveRef.current = false;
    // Clear translate mode in UI
    window.dispatchEvent(new Event("translate-clear"));
  }, [revertToOriginal]);

  useEffect(() => {
    if (!map) return;

    const handleMode = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode: boolean }>;
      isActiveRef.current = customEvent.detail?.mode ?? false;

      // Remove existing translate interaction
      if (translateRef.current) {
        map.removeInteraction(translateRef.current);
        translateRef.current = null;
      }

      if (!isActiveRef.current || selectedFeatureIds.size === 0) return;

      // Store original geometries
      storeOriginalGeometries();

      // Collect OL Feature objects that match selected IDs
      const selectedOlFeatures = new Collection<OlFeature>();

      olLayersRef.current?.forEach((olLayer) => {
        const source = olLayer.getSource();
        source?.getFeatures().forEach((f) => {
          if (selectedFeatureIds.has(f.get("_id") as number)) {
            selectedOlFeatures.push(f);
          }
        });
      });

      if (selectedOlFeatures.getLength() === 0) return;

      const translate = new Translate({ features: selectedOlFeatures });

      // Track changes during translate but don't save yet
      translate.on("translateend", (e) => {
        e.features.forEach((f) => {
          const id = f.get("_id") as number;
          if (!id) return;
          // Store pending change
          pendingChangesRef.current.set(id, f.getGeometry()!.clone());
        });
      });

      map.addInteraction(translate);
      translateRef.current = translate;
    };

    const handleClear = () => {
      if (isActiveRef.current) {
        cancelTranslate();
      }
      isActiveRef.current = false;
      if (translateRef.current) {
        map.removeInteraction(translateRef.current);
        translateRef.current = null;
      }
    };

    window.addEventListener("translate-mode", handleMode);
    window.addEventListener("translate-clear", handleClear);

    // Keyboard handler for Enter (save) and ESC (cancel)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isActiveRef.current) return;

      if (e.key === "Enter") {
        e.preventDefault();
        saveTranslate();
        // Clear translate mode after saving
        window.dispatchEvent(new Event("translate-clear"));
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancelTranslate();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("translate-mode", handleMode);
      window.removeEventListener("translate-clear", handleClear);
      window.removeEventListener("keydown", handleKeyDown);
      if (translateRef.current) {
        map.removeInteraction(translateRef.current);
        translateRef.current = null;
      }
    };
  }, [
    map,
    selectedFeatureIds,
    olLayersRef,
    storeOriginalGeometries,
    saveTranslate,
    cancelTranslate,
  ]);
}
