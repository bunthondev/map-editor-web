import { useState, useEffect } from "react";
import { MapView } from "@/components/map/MapView";
import { BaseMapSwitcher } from "@/components/map/BaseMapSwitcher";
import { CoordinateDisplay } from "@/components/map/CoordinateDisplay";
import { TransformExitButton } from "@/components/map/TransformExitButton";
import { useLayerSync } from "@/hooks/useLayerSync";
import { useDrawing } from "@/hooks/useDrawing";
import { useSelection } from "@/hooks/useSelection";
import { useModify } from "@/hooks/useModify";
import { useDeleteFeature } from "@/hooks/useDeleteFeature";
import { useSplit } from "@/hooks/useSplit";
import { useMerge } from "@/hooks/useMerge";
import { useSnapEnhanced } from "@/hooks/useSnapEnhanced";
import { useBuffer } from "@/hooks/useBuffer";
import { useBufferCut } from "@/hooks/useBufferCut";
import { useHole } from "@/hooks/useHole";
import { useBooleanOps } from "@/hooks/useBooleanOps";
import { useSimplify } from "@/hooks/useSimplify";
import { useTransform } from "@/hooks/useTransform";
import { useTranslate } from "@/hooks/useTranslate";
import { useSharedBorder } from "@/hooks/useSharedBorder";
import { useTraceBorder } from "@/hooks/useTraceBorder";
import { useUndoRedo } from "@/hooks/useUndoRedo";
import { useTopologyValidation } from "@/hooks/useTopologyValidation";
import { useMeasure } from "@/hooks/useMeasure";
import { useZoom } from "@/hooks/useZoom";
import { useFeaturePopup } from "@/hooks/useFeaturePopup";

export function MapCanvas() {
  const olLayersRef = useLayerSync();
  const [activeTransformMode, setActiveTransformMode] = useState<
    "rotate" | "scale" | "move" | null
  >(null);

  // Track active transform/translate mode
  useEffect(() => {
    const handleTransformMode = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        mode: "rotate" | "scale" | null;
      };
      if (detail.mode) {
        setActiveTransformMode(detail.mode);
      } else if (activeTransformMode !== "move") {
        setActiveTransformMode(null);
      }
    };

    const handleTranslateMode = (e: Event) => {
      const detail = (e as CustomEvent).detail as { mode: boolean };
      if (detail.mode) {
        setActiveTransformMode("move");
      } else if (activeTransformMode === "move") {
        setActiveTransformMode(null);
      }
    };

    const handleClear = () => {
      setActiveTransformMode(null);
    };

    window.addEventListener("transform-mode", handleTransformMode);
    window.addEventListener("translate-mode", handleTranslateMode);
    window.addEventListener("transform-clear", handleClear);
    window.addEventListener("translate-clear", handleClear);

    return () => {
      window.removeEventListener("transform-mode", handleTransformMode);
      window.removeEventListener("translate-mode", handleTranslateMode);
      window.removeEventListener("transform-clear", handleClear);
      window.removeEventListener("translate-clear", handleClear);
    };
  }, [activeTransformMode]);

  // ESC key handler for MapCanvas
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && activeTransformMode) {
        // Clear all transform modes
        window.dispatchEvent(new Event("transform-clear"));
        window.dispatchEvent(new Event("translate-clear"));
        setActiveTransformMode(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTransformMode]);

  const handleExitTransform = () => {
    window.dispatchEvent(new Event("transform-clear"));
    window.dispatchEvent(new Event("translate-clear"));
    setActiveTransformMode(null);
  };

  useDrawing(olLayersRef);
  useSelection(olLayersRef);
  useModify(olLayersRef);
  useDeleteFeature(olLayersRef);
  useSplit(olLayersRef);
  useMerge(olLayersRef);
  useSnapEnhanced(olLayersRef);
  useBuffer(olLayersRef);
  useBufferCut(olLayersRef);
  useHole(olLayersRef);
  useBooleanOps(olLayersRef);
  useSimplify(olLayersRef);
  useTransform(olLayersRef);
  useTranslate(olLayersRef);
  useSharedBorder(olLayersRef);
  useTraceBorder(olLayersRef);
  useUndoRedo();
  useTopologyValidation();
  useMeasure();
  useZoom(olLayersRef);
  useFeaturePopup(olLayersRef);

  return (
    <div className="relative h-full w-full">
      <MapView />
      <BaseMapSwitcher />
      <CoordinateDisplay />
      <TransformExitButton
        mode={activeTransformMode}
        onExit={handleExitTransform}
      />
    </div>
  );
}
