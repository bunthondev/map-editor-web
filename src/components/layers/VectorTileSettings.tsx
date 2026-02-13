import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Layers } from "lucide-react";
import type { Layer } from "@/types";
import {
  enableVectorTiles,
  disableVectorTiles,
  getTileMetadata,
} from "@/hooks/useVectorTileLayer";

interface VectorTileSettingsProps {
  layer: Layer;
  onUpdate: () => void;
}

export function VectorTileSettings({
  layer,
  onUpdate,
}: VectorTileSettingsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [metadata, setMetadata] = useState<{
    minzoom: number;
    maxzoom: number;
    bounds: number[];
  } | null>(null);

  const handleToggle = async () => {
    setIsLoading(true);
    try {
      if (layer.vector_tile_enabled) {
        await disableVectorTiles(layer.id);
        setMetadata(null);
      } else {
        await enableVectorTiles(layer.id);
        const meta = await getTileMetadata(layer.id);
        setMetadata(meta);
      }
      onUpdate();
    } catch (error) {
      console.error("Failed to toggle vector tiles:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMetadata = async () => {
    if (layer.vector_tile_enabled) {
      try {
        const meta = await getTileMetadata(layer.id);
        setMetadata(meta);
      } catch (error) {
        console.error("Failed to load metadata:", error);
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 w-6 p-0"
          onClick={() => {
            loadMetadata();
          }}
        >
          <Layers
            className={`h-3.5 w-3.5 ${layer.vector_tile_enabled ? "text-green-500" : ""}`}
          />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Vector Tiles: {layer.name}</DialogTitle>
          <DialogDescription>
            Enable vector tiles for better performance with large datasets.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="flex items-center justify-between">
            <span>
              Status: {layer.vector_tile_enabled ? "Enabled" : "Disabled"}
            </span>
            <Button
              onClick={handleToggle}
              disabled={isLoading}
              variant={layer.vector_tile_enabled ? "destructive" : "default"}
              size="sm"
            >
              {layer.vector_tile_enabled ? "Disable" : "Enable"}
            </Button>
          </div>

          {layer.vector_tile_enabled && metadata && (
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>Min Zoom: {metadata.minzoom}</p>
              <p>Max Zoom: {metadata.maxzoom}</p>
              <p>Bounds: {metadata.bounds?.join(", ")}</p>
            </div>
          )}

          <div className="text-xs text-muted-foreground">
            Vector tiles provide efficient rendering for layers with thousands
            of features. When enabled, features are served as tiles and rendered
            on the GPU.
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
