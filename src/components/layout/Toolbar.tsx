import { useState, useEffect } from "react";
import { DrawingToolbar } from "@/components/drawing/DrawingToolbar";
import { useLayerStore } from "@/stores/layerStore";
import { useAuthStore } from "@/stores/authStore";
import { useSelectionStore } from "@/stores/selectionStore";
import { useHistoryStore } from "@/stores/historyStore";
import { useFeatureStore } from "@/stores/featureStore";
import { Button } from "@/components/ui/button";
import {
  LogOut,
  Trash2,
  Merge,
  Circle,
  Layers,
  Minus,
  FlipVertical,
  Minimize2,
  RotateCw,
  Maximize2,
  Undo2,
  Redo2,
  ShieldCheck,
  Ruler,
  PenTool,
  Filter,
  ChevronDown,
  BoxSelect,
  Move,
  Calculator,
} from "lucide-react";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { DeleteConfirmDialog } from "@/components/ui/delete-confirm-dialog";

export function Toolbar() {
  const { activeLayerId, layers } = useLayerStore();
  const { logout, user } = useAuthStore();
  const { selectedFeatureIds, selectMultiple } = useSelectionStore();
  const { undo, redo, undoStack, redoStack } = useHistoryStore();
  const activeLayer = layers.find((l) => l.id === activeLayerId);
  const canEdit = user?.role === "admin" || user?.role === "editor";

  const [bufferOpen, setBufferOpen] = useState(false);
  const [bufferDistance, setBufferDistance] = useState(100);
  const [bufferCutOpen, setBufferCutOpen] = useState(false);
  const [bufferCutDistance, setBufferCutDistance] = useState(10);
  const [simplifyOpen, setSimplifyOpen] = useState(false);
  const [simplifyTolerance, setSimplifyTolerance] = useState(50);
  const [transformMode, setTransformMode] = useState<"rotate" | "scale" | null>(
    null,
  );
  const [translateMode, setTranslateMode] = useState(false);
  const [measureMode, setMeasureMode] = useState<"distance" | "area" | null>(
    null,
  );
  const [queryOpen, setQueryOpen] = useState(false);
  const [queryExpr, setQueryExpr] = useState("");
  const [queryError, setQueryError] = useState<string | null>(null);
  const [queryResults, setQueryResults] = useState<number>(0);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const { loadFeatures } = useFeatureStore();

  // Measure mode
  useEffect(() => {
    if (measureMode) {
      window.dispatchEvent(
        new CustomEvent("measure-mode", { detail: { mode: measureMode } }),
      );
    } else {
      window.dispatchEvent(new Event("measure-clear"));
    }
  }, [measureMode]);

  // Attribute query handler with improved parsing
  const handleQuery = async () => {
    if (!activeLayerId || !queryExpr.trim()) return;

    setQueryError(null);
    setQueryResults(0);

    const fc = await loadFeatures(activeLayerId);
    if (!fc) {
      setQueryError("Failed to load features");
      return;
    }

    // Improved parser: handles quoted strings and validates syntax
    // Format: property operator value
    // Examples: name = "Main Road", area > 100, type contains building
    const trimmedExpr = queryExpr.trim();

    // Match: property name, operator, and value (quoted or unquoted)
    const match = trimmedExpr.match(
      /^(\w+)\s*(=|!=|>|<|>=|<=|contains|startsWith|endsWith)\s*(.+)$/i,
    );

    if (!match) {
      setQueryError("Invalid query format. Use: property operator value");
      return;
    }

    const [, key, op, rawVal] = match;

    // Handle quoted values
    let val = rawVal.trim();
    const isQuoted = val.startsWith('"') && val.endsWith('"');
    if (isQuoted) {
      val = val.slice(1, -1); // Remove quotes
    }

    const valNum = Number(val);
    const valAsNumber = !isNaN(valNum) && !isQuoted ? valNum : null;

    const matchingIds = fc.features
      .filter((f) => {
        const prop = f.properties[key];
        if (prop === undefined || prop === null) return false;

        const propStr = String(prop);

        switch (op.toLowerCase()) {
          case "=":
            return valAsNumber !== null
              ? Number(prop) === valAsNumber
              : propStr.toLowerCase() === String(val).toLowerCase();
          case "!=":
            return propStr.toLowerCase() !== String(val).toLowerCase();
          case ">":
            return (
              !isNaN(Number(prop)) &&
              valAsNumber !== null &&
              Number(prop) > valAsNumber
            );
          case "<":
            return (
              !isNaN(Number(prop)) &&
              valAsNumber !== null &&
              Number(prop) < valAsNumber
            );
          case ">=":
            return (
              !isNaN(Number(prop)) &&
              valAsNumber !== null &&
              Number(prop) >= valAsNumber
            );
          case "<=":
            return (
              !isNaN(Number(prop)) &&
              valAsNumber !== null &&
              Number(prop) <= valAsNumber
            );
          case "contains":
            return propStr.toLowerCase().includes(String(val).toLowerCase());
          case "startswith":
            return propStr.toLowerCase().startsWith(String(val).toLowerCase());
          case "endswith":
            return propStr.toLowerCase().endsWith(String(val).toLowerCase());
          default:
            return false;
        }
      })
      .map((f) => f.id);

    setQueryResults(matchingIds.length);

    if (matchingIds.length > 0) {
      selectMultiple(matchingIds);
      setTimeout(() => setQueryOpen(false), 500); // Brief delay to show count
    } else {
      setQueryError("No matching features found");
    }
  };

  // Transform mode
  useEffect(() => {
    if (transformMode) {
      window.dispatchEvent(
        new CustomEvent("transform-mode", { detail: { mode: transformMode } }),
      );
    } else {
      window.dispatchEvent(new Event("transform-clear"));
    }
  }, [transformMode]);

  // Clear transform when selection changes
  useEffect(() => {
    if (selectedFeatureIds.size === 0) {
      setTransformMode(null);
      setTranslateMode(false);
    }
  }, [selectedFeatureIds]);

  // ESC key to exit transform/translate mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (transformMode || translateMode) {
          setTransformMode(null);
          setTranslateMode(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [transformMode, translateMode]);

  // Translate mode
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("translate-mode", { detail: { mode: translateMode } }),
    );
    if (!translateMode) {
      window.dispatchEvent(new Event("translate-clear"));
    }
  }, [translateMode]);

  // Buffer preview
  useEffect(() => {
    if (bufferOpen) {
      window.dispatchEvent(
        new CustomEvent("buffer-preview", {
          detail: { distance: bufferDistance },
        }),
      );
    }
  }, [bufferDistance, bufferOpen]);

  useEffect(() => {
    if (!bufferOpen) {
      window.dispatchEvent(new Event("buffer-clear"));
    }
  }, [bufferOpen]);

  // Simplify preview
  useEffect(() => {
    if (simplifyOpen) {
      window.dispatchEvent(
        new CustomEvent("simplify-preview", {
          detail: { tolerance: simplifyTolerance },
        }),
      );
    }
  }, [simplifyTolerance, simplifyOpen]);

  useEffect(() => {
    if (!simplifyOpen) {
      window.dispatchEvent(new Event("simplify-clear"));
    }
  }, [simplifyOpen]);

  const handleMerge = () => {
    window.dispatchEvent(new Event("merge-selected"));
  };

  const handleBooleanOp = (op: string) => {
    window.dispatchEvent(new CustomEvent("boolean-op", { detail: { op } }));
  };

  const handleBufferApply = () => {
    window.dispatchEvent(
      new CustomEvent("buffer-apply", { detail: { distance: bufferDistance } }),
    );
    setBufferOpen(false);
  };

  const handleBufferCutApply = () => {
    window.dispatchEvent(
      new CustomEvent("buffer-cut-apply", {
        detail: { distance: bufferCutDistance },
      }),
    );
    setBufferCutOpen(false);
  };

  const handleSimplifyApply = () => {
    window.dispatchEvent(
      new CustomEvent("simplify-apply", {
        detail: { tolerance: simplifyTolerance },
      }),
    );
    setSimplifyOpen(false);
  };

  const hasSelection = selectedFeatureIds.size > 0 && canEdit;

  return (
    <div className="flex w-full items-center gap-2">
      <DrawingToolbar />
      <Separator orientation="vertical" className="h-6" />

      {/* History */}
      {canEdit && (
        <>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            title="Undo (Ctrl+Z)"
            disabled={undoStack.length === 0}
            onClick={undo}
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            title="Redo (Ctrl+Y)"
            disabled={redoStack.length === 0}
            onClick={redo}
          >
            <Redo2 className="h-4 w-4" />
          </Button>
        </>
      )}

      {/* Selection Info */}
      {selectedFeatureIds.size > 0 && (
        <>
          <Separator orientation="vertical" className="h-6" />
          <span className="text-xs text-muted-foreground">
            {selectedFeatureIds.size} selected
          </span>
        </>
      )}

      {/* Operations Menu */}
      {hasSelection && (
        <>
          <Separator orientation="vertical" className="h-6" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 gap-1">
                <BoxSelect className="h-4 w-4" />
                <span className="text-xs">Operations</span>
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem
                onClick={() => setDeleteConfirmOpen(true)}
                className="text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Selected
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                Boolean Operations
              </div>
              <DropdownMenuItem
                onClick={handleMerge}
                disabled={selectedFeatureIds.size < 2}
              >
                <Merge className="mr-2 h-4 w-4" />
                Union / Merge
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleBooleanOp("intersect")}
                disabled={selectedFeatureIds.size !== 2}
              >
                <Layers className="mr-2 h-4 w-4" />
                Intersect
                <span className="ml-auto text-[10px] text-muted-foreground">
                  2 features
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleBooleanOp("difference")}
                disabled={selectedFeatureIds.size !== 2}
              >
                <Minus className="mr-2 h-4 w-4" />
                Difference
                <span className="ml-auto text-[10px] text-muted-foreground">
                  2 features
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleBooleanOp("symmetric_difference")}
                disabled={selectedFeatureIds.size !== 2}
              >
                <FlipVertical className="mr-2 h-4 w-4" />
                Symmetric Difference (XOR)
                <span className="ml-auto text-[10px] text-muted-foreground">
                  2 features
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent("shared-border-mode", {
                      detail: { mode: true },
                    }),
                  );
                }}
              >
                <BoxSelect className="mr-2 h-4 w-4" />
                Find Shared Borders
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  window.dispatchEvent(new Event("shared-border-clear"));
                }}
                className="text-muted-foreground"
              >
                <BoxSelect className="mr-2 h-4 w-4" />
                Clear Border Highlight
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <Dialog open={bufferCutOpen} onOpenChange={setBufferCutOpen}>
                <DialogTrigger asChild>
                  <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                    <Minus className="mr-2 h-4 w-4" />
                    Buffer Cut (Road Reserve)...
                    <span className="ml-auto text-[10px] text-muted-foreground">
                      Line + Polygon
                    </span>
                  </DropdownMenuItem>
                </DialogTrigger>
                <DialogContent position="top-right" className="w-80">
                  <DialogHeader>
                    <DialogTitle>Buffer Cut - Road Reserve</DialogTitle>
                  </DialogHeader>
                  <div className="flex flex-col gap-4 py-4">
                    <p className="text-xs text-muted-foreground">
                      Select a line (road) and polygons (land). The buffered
                      road area will be cut from the land parcels.
                    </p>
                    <div className="flex items-center gap-3">
                      <Slider
                        value={[bufferCutDistance]}
                        onValueChange={([v]) => {
                          setBufferCutDistance(v);
                          window.dispatchEvent(
                            new CustomEvent("buffer-cut-preview", {
                              detail: { distance: v },
                            }),
                          );
                        }}
                        min={1}
                        max={100}
                        step={1}
                        className="flex-1"
                      />
                      <Input
                        type="number"
                        value={bufferCutDistance}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 1;
                          setBufferCutDistance(val);
                          window.dispatchEvent(
                            new CustomEvent("buffer-cut-preview", {
                              detail: { distance: val },
                            }),
                          );
                        }}
                        className="h-8 w-20 text-xs"
                        min={1}
                      />
                      <span className="text-xs text-muted-foreground">m</span>
                    </div>
                    <Button size="sm" onClick={handleBufferCutApply}>
                      Apply Buffer Cut
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Transform Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 gap-1">
                <Move className="h-4 w-4" />
                <span className="text-xs">Transform</span>
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem
                onClick={() =>
                  setTransformMode(transformMode === "rotate" ? null : "rotate")
                }
              >
                <RotateCw className="mr-2 h-4 w-4" />
                Rotate
                {transformMode === "rotate" && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    Active
                  </span>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  setTransformMode(transformMode === "scale" ? null : "scale")
                }
              >
                <Maximize2 className="mr-2 h-4 w-4" />
                Scale
                {transformMode === "scale" && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    Active
                  </span>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  // Clear other transform modes when enabling translate
                  if (!translateMode) {
                    setTransformMode(null);
                  }
                  setTranslateMode(!translateMode);
                }}
              >
                <Move className="mr-2 h-4 w-4" />
                Move (Drag)
                {translateMode && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    Active
                  </span>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                Geometry Operations
              </div>
              <Dialog open={bufferOpen} onOpenChange={setBufferOpen}>
                <DialogTrigger asChild>
                  <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                    <Circle className="mr-2 h-4 w-4" />
                    Buffer...
                  </DropdownMenuItem>
                </DialogTrigger>
                <DialogContent position="top-right" className="w-80">
                  <DialogHeader>
                    <DialogTitle>Buffer Distance</DialogTitle>
                  </DialogHeader>
                  <div className="flex flex-col gap-4 py-4">
                    <div className="flex items-center gap-3">
                      <Slider
                        value={[bufferDistance]}
                        onValueChange={([v]) => setBufferDistance(v)}
                        min={1}
                        max={5000}
                        step={1}
                        className="flex-1"
                      />
                      <Input
                        type="number"
                        value={bufferDistance}
                        onChange={(e) =>
                          setBufferDistance(Number(e.target.value) || 1)
                        }
                        className="h-8 w-20 text-xs"
                        min={1}
                      />
                      <span className="text-xs text-muted-foreground">m</span>
                    </div>
                    <Button size="sm" onClick={handleBufferApply}>
                      Apply Buffer
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
              <Dialog open={simplifyOpen} onOpenChange={setSimplifyOpen}>
                <DialogTrigger asChild>
                  <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                    <Minimize2 className="mr-2 h-4 w-4" />
                    Simplify...
                  </DropdownMenuItem>
                </DialogTrigger>
                <DialogContent position="top-right" className="w-80">
                  <DialogHeader>
                    <DialogTitle>Simplify Tolerance</DialogTitle>
                  </DialogHeader>
                  <div className="flex flex-col gap-4 py-4">
                    <div className="flex items-center gap-3">
                      <Slider
                        value={[simplifyTolerance]}
                        onValueChange={([v]) => setSimplifyTolerance(v)}
                        min={1}
                        max={500}
                        step={1}
                        className="flex-1"
                      />
                      <Input
                        type="number"
                        value={simplifyTolerance}
                        onChange={(e) =>
                          setSimplifyTolerance(Number(e.target.value) || 1)
                        }
                        className="h-8 w-20 text-xs"
                        min={1}
                      />
                    </div>
                    <Button size="sm" onClick={handleSimplifyApply}>
                      Apply Simplify
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}

      {/* Measure Menu */}
      <Separator orientation="vertical" className="h-6" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1"
            title="Measure tools"
          >
            <Calculator className="h-4 w-4" />
            <span className="text-xs">Measure</span>
            <ChevronDown className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem
            onClick={() =>
              setMeasureMode(measureMode === "distance" ? null : "distance")
            }
          >
            <Ruler className="mr-2 h-4 w-4" />
            Distance
            {measureMode === "distance" && (
              <span className="ml-auto text-xs text-muted-foreground">
                Active
              </span>
            )}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              setMeasureMode(measureMode === "area" ? null : "area")
            }
          >
            <PenTool className="mr-2 h-4 w-4" />
            Area
            {measureMode === "area" && (
              <span className="ml-auto text-xs text-muted-foreground">
                Active
              </span>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Query */}
      {activeLayerId && (
        <Popover open={queryOpen} onOpenChange={setQueryOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1"
              title="Query features by attribute"
            >
              <Filter className="h-4 w-4" />
              <span className="text-xs">Query</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80" align="start">
            <div className="flex flex-col gap-3">
              <span className="text-sm font-medium">Attribute Query</span>
              <p className="text-xs text-muted-foreground">
                Examples: name = river, area &gt; 100, type != road
              </p>
              <p className="text-xs text-muted-foreground">
                Operators: =, !=, &gt;, &lt;, &gt;=, &lt;=, contains,
                startsWith, endsWith
              </p>
              <Input
                placeholder="property operator value"
                value={queryExpr}
                onChange={(e) => {
                  setQueryExpr(e.target.value);
                  setQueryError(null);
                  setQueryResults(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleQuery();
                }}
                className="text-xs"
              />
              {queryError && (
                <p className="text-xs text-destructive">{queryError}</p>
              )}
              {queryResults > 0 && (
                <p className="text-xs text-green-600">
                  Found {queryResults} matching feature
                  {queryResults !== 1 ? "s" : ""}
                </p>
              )}
              <Button size="sm" onClick={handleQuery}>
                Select Matching
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}

      {/* Validate */}
      {activeLayer && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7"
          title="Validate topology"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent("topology-validate", {
                detail: { layerId: activeLayer.id },
              }),
            );
          }}
        >
          <ShieldCheck className="mr-1 h-4 w-4" />
          <span className="text-xs">Validate</span>
        </Button>
      )}

      <div className="flex-1" />

      {/* Settings */}
      <SettingsDialog />

      <Separator orientation="vertical" className="h-6" />

      {/* User */}
      <span className="text-xs text-muted-foreground">
        {user?.name}
        {user?.role && (
          <span className="ml-1 rounded bg-muted px-1 py-0.5 text-[10px] uppercase">
            {user.role}
          </span>
        )}
      </span>
      <Button variant="ghost" size="sm" onClick={logout} title="Logout">
        <LogOut className="h-4 w-4" />
      </Button>

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        onConfirm={() =>
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete" }))
        }
        count={selectedFeatureIds.size}
      />
    </div>
  );
}
