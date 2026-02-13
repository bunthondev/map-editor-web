import { useFeatureStore } from "@/stores/featureStore";
import { useLayerStore } from "@/stores/layerStore";
import { useSelectionStore } from "@/stores/selectionStore";
import { useAuthStore } from "@/stores/authStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { Toggle } from "@/components/ui/toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import {
  MousePointer,
  MapPin,
  Minus,
  Pentagon,
  Scissors,
  CircleDot,
  Spline,
  ChevronDown,
  SquareDashed,
  Pencil,
} from "lucide-react";
import type { DrawMode } from "@/types";

interface ToolDef {
  mode: DrawMode;
  icon: React.ElementType;
  label: string;
  requiresSelection?: boolean;
  requiresSingleSelection?: boolean;
}

const drawingTools: ToolDef[] = [
  { mode: "none", icon: MousePointer, label: "Select" },
  { mode: "boxselect", icon: SquareDashed, label: "Box Select" },
  { mode: "point", icon: MapPin, label: "Point" },
  { mode: "linestring", icon: Minus, label: "Line" },
  { mode: "polygon", icon: Pentagon, label: "Polygon" },
  { mode: "traceborder", icon: Pencil, label: "Trace Border" },
];

const advancedTools: ToolDef[] = [
  { mode: "split", icon: Scissors, label: "Split", requiresSelection: true },
  {
    mode: "hole",
    icon: CircleDot,
    label: "Add Hole",
    requiresSingleSelection: true,
  },
];

export function DrawingToolbar() {
  const { drawMode, setDrawMode, freehand, setFreehand } = useFeatureStore();
  const { activeLayerId } = useLayerStore();
  const { selectedFeatureIds } = useSelectionStore();
  const { user } = useAuthStore();
  const { snapToSharedBorders } = useSettingsStore();
  const isViewer = user?.role === "viewer";

  const allTools = [...drawingTools, ...advancedTools];
  const activeTool =
    allTools.find((t) => t.mode === drawMode) || drawingTools[0];

  const isToolDisabled = (tool: ToolDef): boolean => {
    if (tool.mode !== "none" && isViewer) return true;
    if (tool.mode !== "none" && !activeLayerId) return true;
    if (tool.requiresSelection && selectedFeatureIds.size === 0) return true;
    if (tool.requiresSingleSelection && selectedFeatureIds.size !== 1)
      return true;
    return false;
  };

  const getToolTooltip = (tool: ToolDef): string => {
    if (
      (tool.requiresSelection || tool.requiresSingleSelection) &&
      selectedFeatureIds.size === 0
    ) {
      return "Select a feature first";
    }
    if (tool.mode !== "none" && !activeLayerId) {
      return "Select a layer first";
    }
    return tool.label;
  };

  return (
    <div className="flex items-center gap-1">
      {/* Drawing Tools Menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2"
            disabled={isViewer}
          >
            <activeTool.icon className="h-4 w-4" />
            <span className="text-xs">{activeTool.label}</span>
            <ChevronDown className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-[160px]">
          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
            Drawing Tools
          </div>
          {drawingTools.map((tool) => (
            <DropdownMenuItem
              key={tool.mode}
              onClick={() => setDrawMode(tool.mode)}
              disabled={isToolDisabled(tool)}
              className="gap-2"
            >
              <tool.icon className="h-4 w-4" />
              <span>{tool.label}</span>
              {drawMode === tool.mode && (
                <span className="ml-auto text-xs text-muted-foreground">
                  Active
                </span>
              )}
            </DropdownMenuItem>
          ))}

          <DropdownMenuSeparator />

          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
            Advanced Operations
          </div>
          {advancedTools.map((tool) => (
            <DropdownMenuItem
              key={tool.mode}
              onClick={() => setDrawMode(tool.mode)}
              disabled={isToolDisabled(tool)}
              title={getToolTooltip(tool)}
              className="gap-2"
            >
              <tool.icon className="h-4 w-4" />
              <span>{tool.label}</span>
              {drawMode === tool.mode && (
                <span className="ml-auto text-xs text-muted-foreground">
                  Active
                </span>
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Separator orientation="vertical" className="h-6" />

      {/* Modifiers */}
      <Toggle
        pressed={freehand}
        onPressedChange={() => setFreehand(!freehand)}
        size="sm"
        aria-label="Freehand"
        disabled={
          isViewer ||
          drawMode === "none" ||
          drawMode === "point" ||
          drawMode === "split" ||
          drawMode === "hole"
        }
        title="Freehand drawing"
      >
        <Spline className="h-4 w-4" />
        <span className="ml-1 text-xs">Free</span>
      </Toggle>

      {/* Shared Border Snap Indicator */}
      {snapToSharedBorders && drawMode !== "none" && (
        <>
          <Separator orientation="vertical" className="h-6" />
          <span className="text-xs text-green-600 font-medium flex items-center gap-1">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            Border Snap
          </span>
        </>
      )}
    </div>
  );
}
