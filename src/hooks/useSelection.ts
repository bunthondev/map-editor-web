import { useEffect, useRef } from "react";
import Select from "ol/interaction/Select";
import DragBox from "ol/interaction/DragBox";
import { click, platformModifierKeyOnly, always } from "ol/events/condition";
import type VectorLayer from "ol/layer/Vector";
import { useMapStore } from "@/stores/mapStore";
import { useSelectionStore } from "@/stores/selectionStore";
import { useFeatureStore } from "@/stores/featureStore";
import { getHighlightStyle } from "@/utils/style";

export function useSelection(
  olLayersRef: React.RefObject<Map<number, VectorLayer> | null>,
) {
  const { map } = useMapStore();
  const { drawMode, setDrawMode } = useFeatureStore();
  const { selectFeature, deselectAll, selectMultiple } = useSelectionStore();
  const selectRef = useRef<Select | null>(null);
  const dragBoxRef = useRef<DragBox | null>(null);

  useEffect(() => {
    if (!map) return;

    // Cleanup previous interactions
    if (selectRef.current) {
      map.removeInteraction(selectRef.current);
      selectRef.current = null;
    }
    if (dragBoxRef.current) {
      map.removeInteraction(dragBoxRef.current);
      dragBoxRef.current = null;
    }

    // Only enable selection when not drawing (except boxselect mode)
    if (drawMode !== "none" && drawMode !== "boxselect") return;

    const isBoxSelectMode = drawMode === "boxselect";

    const selectInteraction = new Select({
      condition: click,
      style: getHighlightStyle(),
      multi: true,
    });

    selectInteraction.on("select", (e) => {
      const shiftHeld = e.mapBrowserEvent?.originalEvent?.shiftKey;
      if (e.selected.length > 0) {
        const ids = e.selected
          .map((f) => f.get("_id") as number)
          .filter(Boolean);
        if (shiftHeld) {
          ids.forEach((id) => selectFeature(id, true));
        } else if (ids.length > 0) {
          selectFeature(ids[0], false);
        }
      } else if (!shiftHeld) {
        deselectAll();
      }
    });

    // DragBox: use always() in boxselect mode, otherwise use platformModifierKeyOnly
    const dragBox = new DragBox({
      condition: isBoxSelectMode ? always : platformModifierKeyOnly,
    });

    dragBox.on("boxend", () => {
      const extent = dragBox.getGeometry().getExtent();
      const ids: number[] = [];

      olLayersRef.current?.forEach((olLayer) => {
        const source = olLayer.getSource();
        source?.forEachFeatureIntersectingExtent(extent, (f) => {
          const id = f.get("_id") as number;
          if (id) ids.push(id);
        });
      });

      if (ids.length > 0) {
        selectMultiple(ids);
      }

      // Exit boxselect mode after selection
      if (isBoxSelectMode) {
        setDrawMode("none");
      }
    });

    map.addInteraction(selectInteraction);
    map.addInteraction(dragBox);
    selectRef.current = selectInteraction;
    dragBoxRef.current = dragBox;

    return () => {
      if (selectRef.current) {
        map.removeInteraction(selectRef.current);
        selectRef.current = null;
      }
      if (dragBoxRef.current) {
        map.removeInteraction(dragBoxRef.current);
        dragBoxRef.current = null;
      }
    };
  }, [
    map,
    drawMode,
    selectFeature,
    deselectAll,
    selectMultiple,
    olLayersRef,
    setDrawMode,
  ]);
}
