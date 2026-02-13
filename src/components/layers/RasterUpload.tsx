import { useState, useCallback } from "react";
import { Upload, Image as ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import apiClient from "@/api/client";
import type { Layer } from "@/types";

interface RasterUploadProps {
  layer: Layer;
  onUpload: () => void;
}

export function RasterUpload({ layer, onUpload }: RasterUploadProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rasterName, setRasterName] = useState("");
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);

      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        const file = e.dataTransfer.files[0];
        if (isValidRasterFile(file)) {
          setSelectedFile(file);
          if (!rasterName) {
            setRasterName(file.name.replace(/\.[^/.]+$/, ""));
          }
        }
      }
    },
    [rasterName],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      if (!rasterName) {
        setRasterName(file.name.replace(/\.[^/.]+$/, ""));
      }
    }
  };

  const isValidRasterFile = (file: File): boolean => {
    const validTypes = [
      "image/tiff",
      "image/geotiff",
      "image/png",
      "image/jpeg",
    ];
    const validExtensions = [
      ".tif",
      ".tiff",
      ".geotiff",
      ".png",
      ".jpg",
      ".jpeg",
    ];

    return (
      validTypes.includes(file.type) ||
      validExtensions.some((ext) => file.name.toLowerCase().endsWith(ext))
    );
  };

  const handleUpload = async () => {
    if (!selectedFile || !rasterName) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("name", rasterName);

      await apiClient.post(`/layers/${layer.id}/rasters`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      onUpload();
      setIsOpen(false);
      setSelectedFile(null);
      setRasterName("");
    } catch (error) {
      console.error("Upload failed:", error);
      alert("Failed to upload raster");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 w-6 p-0"
          title="Upload Raster"
        >
          <ImageIcon className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Upload Raster Image</DialogTitle>
          <DialogDescription>
            Upload GeoTIFF, PNG, or JPEG images to use as raster layers.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Drag and drop zone */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25"
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <input
              type="file"
              id="raster-upload"
              className="hidden"
              accept=".tif,.tiff,.geotiff,.png,.jpg,.jpeg"
              onChange={handleFileChange}
            />
            <label
              htmlFor="raster-upload"
              className="cursor-pointer flex flex-col items-center gap-2"
            >
              <Upload className="h-8 w-8 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                Drag and drop or click to select
              </span>
              <span className="text-xs text-muted-foreground">
                Supports: GeoTIFF, PNG, JPEG (max 100MB)
              </span>
            </label>
          </div>

          {/* Selected file */}
          {selectedFile && (
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4" />
                <span className="text-sm truncate max-w-[200px]">
                  {selectedFile.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={() => {
                  setSelectedFile(null);
                  setRasterName("");
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Raster name */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Raster Name</label>
            <input
              type="text"
              value={rasterName}
              onChange={(e) => setRasterName(e.target.value)}
              placeholder="Enter raster name"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          {/* Upload button */}
          <Button
            onClick={handleUpload}
            disabled={!selectedFile || !rasterName || isUploading}
            className="w-full gap-2"
          >
            <Upload className="h-4 w-4" />
            {isUploading ? "Uploading..." : "Upload Raster"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
