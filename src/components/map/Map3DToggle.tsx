import { useRef, useEffect, useState } from "react";
import { Box as Cube, Map as MapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useCesium3D } from "@/hooks/useCesium3D";
import { useMapStore } from "@/stores/mapStore";

export function Map3DToggle() {
  const { map } = useMapStore();
  const [show3D, setShow3D] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { init3D, destroy3D, isInitialized, flyTo } = useCesium3D();

  useEffect(() => {
    if (show3D && containerRef.current && !isInitialized) {
      init3D(containerRef.current);

      // Get current map center and fly there
      if (map) {
        const view = map.getView();
        const center = view.getCenter();
        if (center) {
          const [lon, lat] = center;
          flyTo(lon, lat, 2000);
        }
      }
    }
  }, [show3D, isInitialized, init3D, map, flyTo]);

  const handleClose = () => {
    setShow3D(false);
    destroy3D();
  };

  return (
    <Dialog
      open={show3D}
      onOpenChange={(open) => {
        if (open) {
          setShow3D(true);
        } else {
          handleClose();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="gap-2"
          title="Open 3D View"
        >
          <Cube className="h-4 w-4" />
          3D
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[90vw] max-h-[90vh] w-full h-full p-0">
        <DialogHeader className="absolute top-4 left-4 z-10 bg-background/80 backdrop-blur-sm p-2 rounded">
          <DialogTitle className="flex items-center gap-2">
            <Cube className="h-4 w-4" />
            3D View
          </DialogTitle>
          <DialogDescription>
            3D visualization powered by Cesium
          </DialogDescription>
        </DialogHeader>

        <div
          ref={containerRef}
          className="w-full h-full min-h-[80vh] rounded-lg overflow-hidden"
        />

        <Button
          variant="secondary"
          size="sm"
          className="absolute bottom-4 right-4 gap-2"
          onClick={handleClose}
        >
          <MapIcon className="h-4 w-4" />
          Back to 2D
        </Button>
      </DialogContent>
    </Dialog>
  );
}
