import { useState } from "react";
import { Download, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { offlineService } from "@/services/offlineService";
import type { Layer } from "@/types";

interface OfflineSyncProps {
  layer: Layer;
  onSync: () => void;
}

export function OfflineSync({ layer, onSync }: OfflineSyncProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);
  const [syncType, setSyncType] = useState<"full" | "bbox">("full");

  const checkAvailability = async () => {
    const available = await offlineService.isLayerAvailableOffline(layer.id);
    setIsAvailable(available);
  };

  const handleSync = async () => {
    setIsLoading(true);
    try {
      await offlineService.syncLayer(layer.id, syncType);
      setIsAvailable(true);
      onSync();
    } catch (error) {
      console.error("Failed to sync layer:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemove = async () => {
    setIsLoading(true);
    try {
      await offlineService.removeOfflineLayer(layer.id);
      setIsAvailable(false);
      onSync();
    } catch (error) {
      console.error("Failed to remove offline layer:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 w-6 p-0"
          onClick={() => checkAvailability()}
        >
          <Download
            className={`h-3.5 w-3.5 ${isAvailable ? "text-green-500" : ""}`}
          />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Offline Sync: {layer.name}</DialogTitle>
          <DialogDescription>
            Sync this layer for offline use. You can work without internet
            connection.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {!isAvailable ? (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">Sync Type</label>
                <select
                  value={syncType}
                  onChange={(e) =>
                    setSyncType(e.target.value as "full" | "bbox")
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="full">Full Layer (all features)</option>
                  <option value="bbox">Current Viewport Only</option>
                </select>
              </div>

              <Button
                onClick={handleSync}
                disabled={isLoading}
                className="w-full gap-2"
              >
                <Download className="h-4 w-4" />
                {isLoading ? "Syncing..." : "Sync for Offline"}
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-green-600">
                <Check className="h-4 w-4" />
                <span>Available offline</span>
              </div>

              <Button
                onClick={handleRemove}
                disabled={isLoading}
                variant="destructive"
                className="w-full gap-2"
              >
                <Trash2 className="h-4 w-4" />
                {isLoading ? "Removing..." : "Remove Offline Data"}
              </Button>
            </>
          )}

          <div className="text-xs text-muted-foreground">
            Offline data expires after 7 days and will be automatically removed.
            Changes made offline will be synced when you reconnect.
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
