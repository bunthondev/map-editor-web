import { useState } from "react";
import { Settings2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { useSettingsStore } from "@/stores/settingsStore";

export function SettingsDialog() {
  const [open, setOpen] = useState(false);
  const {
    snapToSharedBorders,
    snapTolerance,
    snapToVertices,
    snapToEdges,
    showLabels,
    showFeatureCount,
    confirmDelete,
    setSnapToSharedBorders,
    setSnapTolerance,
    setSnapToVertices,
    setSnapToEdges,
    setShowLabels,
    setShowFeatureCount,
    setConfirmDelete,
    resetToDefaults,
  } = useSettingsStore();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1"
          title="Settings"
        >
          <Settings2 className="h-4 w-4" />
          <span className="text-xs">Settings</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Application Settings</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-6 py-4">
          {/* Snapping Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground border-b pb-1">
              Snapping
            </h3>

            {/* Shared Border Snapping */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium">
                  Snap to Shared Borders
                </label>
                <p className="text-xs text-muted-foreground">
                  Automatically snap to existing polygon boundaries
                </p>
              </div>
              <button
                onClick={() => setSnapToSharedBorders(!snapToSharedBorders)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  snapToSharedBorders ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    snapToSharedBorders ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {/* Snap Tolerance */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Snap Tolerance</label>
                <span className="text-xs text-muted-foreground">
                  {snapTolerance}px
                </span>
              </div>
              <Slider
                value={[snapTolerance]}
                onValueChange={([v]) => setSnapTolerance(v)}
                min={5}
                max={50}
                step={1}
              />
              <p className="text-xs text-muted-foreground">
                Distance in pixels to search for snap points
              </p>
            </div>

            {/* Snap to Vertices */}
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Snap to Vertices</label>
              <button
                onClick={() => setSnapToVertices(!snapToVertices)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  snapToVertices ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    snapToVertices ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {/* Snap to Edges */}
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Snap to Edges</label>
              <button
                onClick={() => setSnapToEdges(!snapToEdges)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  snapToEdges ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    snapToEdges ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Display Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground border-b pb-1">
              Display
            </h3>

            {/* Show Labels */}
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Show Labels</label>
              <button
                onClick={() => setShowLabels(!showLabels)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  showLabels ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    showLabels ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {/* Show Feature Count */}
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Show Feature Count</label>
              <button
                onClick={() => setShowFeatureCount(!showFeatureCount)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  showFeatureCount ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    showFeatureCount ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Editing Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-muted-foreground border-b pb-1">
              Editing
            </h3>

            {/* Confirm Delete */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <label className="text-sm font-medium">Confirm Delete</label>
                <p className="text-xs text-muted-foreground">
                  Show confirmation dialog before deleting
                </p>
              </div>
              <button
                onClick={() => setConfirmDelete(!confirmDelete)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  confirmDelete ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    confirmDelete ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <DialogFooter className="flex justify-between sm:justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={resetToDefaults}
            className="gap-1"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Defaults
          </Button>
          <Button size="sm" onClick={() => setOpen(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
