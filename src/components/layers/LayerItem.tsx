import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Eye,
  EyeOff,
  Trash2,
  Pencil,
  GripVertical,
  Upload,
  Download,
  FileSpreadsheet,
  FileText,
  ZoomIn,
  FileArchive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import { Folder } from "lucide-react";
import { useLayerStore } from "@/stores/layerStore";
import { useFeatureStore } from "@/stores/featureStore";
import { LayerStyleEditor } from "./LayerStyleEditor";

import { kml } from "@tmcw/togeojson";
import apiClient from "@/api/client";
import type { Layer } from "@/types";

interface LayerItemProps {
  layer: Layer;
  isActive: boolean;
  onSelect: () => void;
}

export function LayerItem({ layer, isActive, onSelect }: LayerItemProps) {
  const { layers, updateLayer, deleteLayer } = useLayerStore();
  const { loadFeatures, saveFeature } = useFeatureStore();
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState(layer.name);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: layer.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleToggleVisibility = (e: React.MouseEvent) => {
    e.stopPropagation();
    updateLayer(layer.id, { visible: !layer.visible });
  };

  const handleRename = () => {
    if (newName.trim() && newName !== layer.name) {
      updateLayer(layer.id, { name: newName.trim() });
    }
    setIsRenaming(false);
  };

  const handleDelete = () => {
    deleteLayer(layer.id);
  };

  const handleExport = async () => {
    try {
      const fc = await loadFeatures(layer.id);
      if (!fc) {
        throw new Error("Failed to load features for export");
      }
      if (fc.features.length === 0) {
        alert("No features to export in this layer");
        return;
      }
      // Strip internal properties
      const cleanFc = {
        type: "FeatureCollection",
        features: fc.features.map((f) => {
          const props = { ...f.properties };
          delete (props as Record<string, unknown>)._id;
          delete (props as Record<string, unknown>)._layer_id;
          return { type: "Feature", geometry: f.geometry, properties: props };
        }),
      };
      const blob = new Blob([JSON.stringify(cleanFc, null, 2)], {
        type: "application/geo+json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${layer.name}.geojson`;
      a.click();
      URL.revokeObjectURL(url);
      console.log(`Exported ${fc.features.length} features to GeoJSON`);
    } catch (error) {
      console.error("Export failed:", error);
      alert(
        `Export failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  };

  const handleImport = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".geojson,.json,.kml";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        let features;

        if (file.name.endsWith(".kml")) {
          const doc = new DOMParser().parseFromString(text, "text/xml");
          // Check for parsing errors
          if (doc.getElementsByTagName("parsererror").length > 0) {
            throw new Error("Failed to parse KML file");
          }
          const fc = kml(doc);
          features = fc.features;
        } else {
          const geojson = JSON.parse(text);
          features =
            geojson.type === "FeatureCollection"
              ? geojson.features
              : geojson.type === "Feature"
                ? [geojson]
                : [{ type: "Feature", geometry: geojson, properties: {} }];
        }

        let importedCount = 0;
        for (const f of features) {
          if (!f.geometry) continue;
          await saveFeature(layer.id, {
            geometry: f.geometry,
            properties: f.properties || {},
          });
          importedCount++;
        }

        console.log(`Successfully imported ${importedCount} features`);
        window.dispatchEvent(
          new CustomEvent("layer-reload", { detail: { layerId: layer.id } }),
        );
      } catch (error) {
        console.error("Import failed:", error);
        alert(
          `Import failed: ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    };
    input.click();
  };

  const handleImportShapefile = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".zip";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        if (!file.name.endsWith(".zip")) {
          throw new Error(
            "Please select a .zip file containing shapefile data",
          );
        }

        const formData = new FormData();
        formData.append("file", file);
        await apiClient.post(`/layers/${layer.id}/import-shapefile`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        console.log("Shapefile imported successfully");
        window.dispatchEvent(
          new CustomEvent("layer-reload", { detail: { layerId: layer.id } }),
        );
      } catch (error) {
        console.error("Shapefile import failed:", error);
        alert(
          `Shapefile import failed: ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    };
    input.click();
  };

  const handleExportKML = async () => {
    try {
      const fc = await loadFeatures(layer.id);
      if (!fc) {
        throw new Error("Failed to load features for export");
      }
      if (fc.features.length === 0) {
        alert("No features to export in this layer");
        return;
      }

      let kmlStr = '<?xml version="1.0" encoding="UTF-8"?>\n';
      kmlStr += '<kml xmlns="http://www.opengis.net/kml/2.2">\n<Document>\n';
      kmlStr += `  <name>${layer.name}</name>\n`;

      for (const f of fc.features) {
        const props = { ...f.properties };
        delete (props as Record<string, unknown>)._id;
        delete (props as Record<string, unknown>)._layer_id;
        delete (props as Record<string, unknown>)._is_valid;

        kmlStr += "  <Placemark>\n";
        const name = (props.name as string) || `Feature ${f.id}`;
        kmlStr += `    <name>${name}</name>\n`;

        // Extended data
        const dataKeys = Object.keys(props).filter((k) => k !== "name");
        if (dataKeys.length > 0) {
          kmlStr += "    <ExtendedData>\n";
          for (const k of dataKeys) {
            kmlStr += `      <Data name="${k}"><value>${String(props[k] ?? "")}</value></Data>\n`;
          }
          kmlStr += "    </ExtendedData>\n";
        }

        // Geometry
        const g = f.geometry;
        if (g.type === "Point") {
          const c = g.coordinates as number[];
          kmlStr += `    <Point><coordinates>${c[0]},${c[1]}${c[2] !== undefined ? "," + c[2] : ""}</coordinates></Point>\n`;
        } else if (g.type === "LineString") {
          const coords = (g.coordinates as number[][])
            .map((c) => `${c[0]},${c[1]}`)
            .join(" ");
          kmlStr += `    <LineString><coordinates>${coords}</coordinates></LineString>\n`;
        } else if (g.type === "Polygon") {
          const rings = g.coordinates as number[][][];
          kmlStr += "    <Polygon>\n";
          rings.forEach((ring, i) => {
            const tag = i === 0 ? "outerBoundaryIs" : "innerBoundaryIs";
            const coords = ring.map((c) => `${c[0]},${c[1]}`).join(" ");
            kmlStr += `      <${tag}><LinearRing><coordinates>${coords}</coordinates></LinearRing></${tag}>\n`;
          });
          kmlStr += "    </Polygon>\n";
        }
        kmlStr += "  </Placemark>\n";
      }

      kmlStr += "</Document>\n</kml>";
      const blob = new Blob([kmlStr], {
        type: "application/vnd.google-earth.kml+xml",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${layer.name}.kml`;
      a.click();
      URL.revokeObjectURL(url);
      console.log(`Exported ${fc.features.length} features to KML`);
    } catch (error) {
      console.error("KML export failed:", error);
      alert(
        `KML export failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  };

  const handleExportCSV = async () => {
    try {
      const fc = await loadFeatures(layer.id);
      if (!fc) {
        throw new Error("Failed to load features for export");
      }
      if (fc.features.length === 0) {
        alert("No features to export in this layer");
        return;
      }

      // Collect all unique property keys
      const allKeys = Array.from(
        new Set(
          fc.features.flatMap((f) =>
            Object.keys(f.properties).filter((k) => !k.startsWith("_")),
          ),
        ),
      );

      const headers = [
        "id",
        "geometry_type",
        "longitude",
        "latitude",
        ...allKeys,
      ];
      const rows = fc.features.map((f) => {
        const coords =
          f.geometry.type === "Point"
            ? (f.geometry.coordinates as number[])
            : null;
        const vals = [
          f.id,
          f.geometry.type,
          coords ? coords[0] : "",
          coords ? coords[1] : "",
          ...allKeys.map((k) => {
            const v = f.properties[k];
            if (v === null || v === undefined) return "";
            const s = String(v);
            return s.includes(",") || s.includes('"') || s.includes("\n")
              ? `"${s.replace(/"/g, '""')}"`
              : s;
          }),
        ];
        return vals.join(",");
      });

      const csv = [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${layer.name}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      console.log(`Exported ${fc.features.length} features to CSV`);
    } catch (error) {
      console.error("CSV export failed:", error);
      alert(
        `CSV export failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  };

  const handleExportShapefile = async () => {
    try {
      const response = await apiClient.get(
        `/layers/${layer.id}/export-shapefile`,
        {
          responseType: "blob",
        },
      );

      const blob = new Blob([response.data], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${layer.name}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      console.log("Shapefile exported successfully");
    } catch (error) {
      console.error("Shapefile export failed:", error);
      alert(
        `Shapefile export failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <div
          ref={setNodeRef}
          style={style}
          className={`flex cursor-pointer items-center gap-1 rounded-md px-1 py-1.5 text-sm ${
            isActive ? "bg-accent text-accent-foreground" : "hover:bg-muted"
          }`}
          onClick={onSelect}
        >
          <div
            className="flex h-6 w-5 cursor-grab items-center justify-center text-muted-foreground hover:text-foreground"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={handleToggleVisibility}
          >
            {layer.visible ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </Button>

          {isRenaming ? (
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onBlur={handleRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleRename();
                if (e.key === "Escape") setIsRenaming(false);
              }}
              className="h-6 text-sm"
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span
              className={`flex-1 truncate ${!layer.visible ? "text-muted-foreground" : ""}`}
            >
              {layer.name}
            </span>
          )}

          <LayerStyleEditor layer={layer} />
          <span className="text-[10px] text-muted-foreground">
            {layer.layer_type === "wms"
              ? "WMS"
              : layer.layer_type === "xyz"
                ? "XYZ"
                : layer.geometry_type === "any"
                  ? ""
                  : layer.geometry_type}
          </span>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent("zoom-to-layer", {
                detail: { layerId: layer.id },
              }),
            );
          }}
        >
          <ZoomIn className="mr-2 h-4 w-4" />
          Zoom to Layer
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => {
            setNewName(layer.name);
            setIsRenaming(true);
          }}
        >
          <Pencil className="mr-2 h-4 w-4" />
          Rename
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            <Folder className="mr-2 h-4 w-4" />
            Move to Group
          </ContextMenuSubTrigger>
          <ContextMenuSubContent>
            <ContextMenuItem
              onClick={() => updateLayer(layer.id, { parent_id: null })}
              disabled={!layer.parent_id}
            >
              <span className={!layer.parent_id ? "font-medium" : ""}>
                No Group
              </span>
            </ContextMenuItem>
            {layers
              .filter((l) => l.layer_type === "group" && l.id !== layer.id)
              .map((group) => (
                <ContextMenuItem
                  key={group.id}
                  onClick={() => updateLayer(layer.id, { parent_id: group.id })}
                  disabled={layer.parent_id === group.id}
                >
                  <span
                    className={
                      layer.parent_id === group.id ? "font-medium" : ""
                    }
                  >
                    {group.name}
                  </span>
                </ContextMenuItem>
              ))}
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={handleImport}>
          <Upload className="mr-2 h-4 w-4" />
          Import (GeoJSON / KML)
        </ContextMenuItem>
        <ContextMenuItem onClick={handleImportShapefile}>
          <Upload className="mr-2 h-4 w-4" />
          Import Shapefile (.zip)
        </ContextMenuItem>
        <ContextMenuItem onClick={handleExport}>
          <Download className="mr-2 h-4 w-4" />
          Export GeoJSON
        </ContextMenuItem>
        <ContextMenuItem onClick={handleExportKML}>
          <FileText className="mr-2 h-4 w-4" />
          Export KML
        </ContextMenuItem>
        <ContextMenuItem onClick={handleExportCSV}>
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Export CSV
        </ContextMenuItem>
        <ContextMenuItem onClick={handleExportShapefile}>
          <FileArchive className="mr-2 h-4 w-4" />
          Export Shapefile (.zip)
        </ContextMenuItem>
        <ContextMenuItem onClick={handleDelete} className="text-destructive">
          <Trash2 className="mr-2 h-4 w-4" />
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
