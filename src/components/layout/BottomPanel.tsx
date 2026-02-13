import { useState, useEffect, useCallback, useMemo } from "react";
import {
  ChevronUp,
  ChevronDown,
  Search,
  ChevronLeft,
  ChevronRight,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useLayerStore } from "@/stores/layerStore";
import { useFeatureStore } from "@/stores/featureStore";
import { useSelectionStore } from "@/stores/selectionStore";
import type { GeoJSONFeature, ColumnSchema } from "@/types";

const PAGE_SIZE = 50;
const COLUMN_TYPES: ColumnSchema["type"][] = [
  "string",
  "integer",
  "float",
  "boolean",
  "date",
];

export function BottomPanel() {
  const { activeLayerId, layers, updateLayer } = useLayerStore();
  const { loadFeatures, updateFeature } = useFeatureStore();
  const { selectedFeatureIds, selectFeature, deselectAll } =
    useSelectionStore();
  const [isOpen, setIsOpen] = useState(false);
  const [features, setFeatures] = useState<GeoJSONFeature[]>([]);
  const [editingCell, setEditingCell] = useState<{
    featureId: number;
    key: string;
  } | null>(null);
  const [editValue, setEditValue] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);

  // Schema editing state
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  const [newColumnType, setNewColumnType] =
    useState<ColumnSchema["type"]>("string");

  const activeLayer = layers.find((l) => l.id === activeLayerId);

  const fetchFeatures = useCallback(async () => {
    if (!activeLayerId) {
      setFeatures([]);
      return;
    }
    const fc = await loadFeatures(activeLayerId);
    if (fc) setFeatures(fc.features);
  }, [activeLayerId, loadFeatures]);

  useEffect(() => {
    if (isOpen) fetchFeatures();
  }, [isOpen, fetchFeatures]);

  // Reset page when search/layer changes
  useEffect(() => {
    setPage(0);
  }, [searchQuery, activeLayerId]);

  // Listen for layer-reload events
  useEffect(() => {
    const handler = (e: Event) => {
      const layerId = (e as CustomEvent).detail?.layerId;
      if (layerId === activeLayerId && isOpen) fetchFeatures();
    };
    window.addEventListener("layer-reload", handler);
    return () => window.removeEventListener("layer-reload", handler);
  }, [activeLayerId, isOpen, fetchFeatures]);

  // Get property keys from schema if defined, otherwise from feature properties
  const propKeys = useMemo(() => {
    // If layer has schema defined, use it
    if (activeLayer?.schema && activeLayer.schema.length > 0) {
      return activeLayer.schema.map((col) => col.name);
    }
    // Otherwise extract from existing feature properties
    return Array.from(
      new Set(
        features.flatMap((f) =>
          Object.keys(f.properties).filter((k) => !k.startsWith("_")),
        ),
      ),
    );
  }, [activeLayer?.schema, features]);

  // Filter features by search query
  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return features;
    const q = searchQuery.toLowerCase();
    return features.filter((f) => {
      // Search in ID
      if (String(f.id).includes(q)) return true;
      // Search in geometry type
      if (f.geometry.type.toLowerCase().includes(q)) return true;
      // Search in all properties
      return Object.values(f.properties).some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(q),
      );
    });
  }, [features, searchQuery]);

  // Sort features
  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (sortKey) {
      arr.sort((a, b) => {
        const av = sortKey === "_id" ? a.id : (a.properties[sortKey] ?? "");
        const bv = sortKey === "_id" ? b.id : (b.properties[sortKey] ?? "");
        if (av < bv) return sortAsc ? -1 : 1;
        if (av > bv) return sortAsc ? 1 : -1;
        return 0;
      });
    }
    return arr;
  }, [filtered, sortKey, sortAsc]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleCellClick = (featureId: number, key: string, value: unknown) => {
    setEditingCell({ featureId, key });
    setEditValue(String(value ?? ""));
  };

  const handleCellSave = async () => {
    if (!editingCell) return;
    const feature = features.find((f) => f.id === editingCell.featureId);
    if (!feature) return;

    const newProps = { ...feature.properties };
    delete (newProps as Record<string, unknown>)._id;
    delete (newProps as Record<string, unknown>)._layer_id;
    delete (newProps as Record<string, unknown>)._is_valid;
    newProps[editingCell.key] = editValue;

    await updateFeature(editingCell.featureId, {
      properties: newProps as Record<string, unknown>,
    });
    setEditingCell(null);
    fetchFeatures();
  };

  const handleRowClick = (featureId: number) => {
    deselectAll();
    selectFeature(featureId);
  };

  const handleRowDoubleClick = (featureId: number) => {
    window.dispatchEvent(
      new CustomEvent("zoom-to-feature", { detail: { featureId } }),
    );
  };

  // Schema management functions
  const handleAddColumn = async () => {
    if (!activeLayer || !newColumnName.trim()) {
      console.log("Cannot add column: missing layer or column name");
      return;
    }

    const currentSchema = activeLayer.schema ?? [];
    if (currentSchema.some((c) => c.name === newColumnName.trim())) {
      alert("Column already exists");
      return;
    }

    try {
      const newSchema = [
        ...currentSchema,
        { name: newColumnName.trim(), type: newColumnType },
      ];
      console.log(
        "Adding column:",
        newColumnName.trim(),
        "to layer:",
        activeLayer.id,
      );
      await updateLayer(activeLayer.id, { schema: newSchema });
      console.log("Column added successfully");
      setNewColumnName("");
      setNewColumnType("string");
    } catch (error) {
      console.error("Failed to add column:", error);
      alert("Failed to add column. Check console for details.");
    }
  };

  const handleRemoveColumn = async (columnName: string) => {
    if (!activeLayer) return;
    try {
      const currentSchema = activeLayer.schema ?? [];
      const newSchema = currentSchema.filter((c) => c.name !== columnName);
      await updateLayer(activeLayer.id, {
        schema: newSchema.length > 0 ? newSchema : null,
      });
      console.log("Column removed:", columnName);
    } catch (error) {
      console.error("Failed to remove column:", error);
      alert("Failed to remove column. Check console for details.");
    }
  };

  if (!activeLayer) {
    return null;
  }

  return (
    <div
      className={`border-t bg-background ${isOpen ? "h-72" : "h-8"} transition-all`}
    >
      <button
        className="flex h-8 w-full items-center justify-between px-3 text-xs hover:bg-muted"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="font-medium">
          Attribute Table{activeLayer ? ` — ${activeLayer.name}` : ""}
          {features.length > 0 &&
            ` (${filtered.length}${filtered.length !== features.length ? `/${features.length}` : ""})`}
        </span>
        {isOpen ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronUp className="h-4 w-4" />
        )}
      </button>

      {isOpen && (
        <>
          <div className="flex items-center gap-2 border-b px-3 py-1">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search features..."
              className="h-6 border-0 bg-transparent p-0 text-xs shadow-none focus-visible:ring-0"
            />
            {sorted.length > PAGE_SIZE && (
              <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 w-5 p-0"
                  disabled={page === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPage(page - 1);
                  }}
                >
                  <ChevronLeft className="h-3 w-3" />
                </Button>
                <span>
                  {page + 1}/{totalPages}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 w-5 p-0"
                  disabled={page >= totalPages - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPage(page + 1);
                  }}
                >
                  <ChevronRight className="h-3 w-3" />
                </Button>
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              className="ml-auto h-6 gap-1 text-xs"
              onClick={() => setSchemaOpen(true)}
            >
              <Settings2 className="h-3 w-3" />
              Manage Columns
            </Button>
          </div>
          <ScrollArea className="h-[calc(100%-4rem)]">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    <th
                      className="cursor-pointer px-3 py-1.5 text-left font-medium hover:bg-accent"
                      onClick={() => handleSort("_id")}
                    >
                      ID {sortKey === "_id" && (sortAsc ? "▲" : "▼")}
                    </th>
                    <th className="px-3 py-1.5 text-left font-medium">Type</th>
                    {propKeys.map((key) => (
                      <th
                        key={key}
                        className="cursor-pointer px-3 py-1.5 text-left font-medium hover:bg-accent"
                        onClick={() => handleSort(key)}
                      >
                        {key} {sortKey === key && (sortAsc ? "▲" : "▼")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paged.map((f) => (
                    <tr
                      key={f.id}
                      className={`cursor-pointer border-t hover:bg-muted/50 ${
                        selectedFeatureIds.has(f.id) ? "bg-accent/50" : ""
                      }`}
                      onClick={() => handleRowClick(f.id)}
                      onDoubleClick={() => handleRowDoubleClick(f.id)}
                    >
                      <td className="px-3 py-1">{f.id}</td>
                      <td className="px-3 py-1">{f.geometry.type}</td>
                      {propKeys.map((key) => (
                        <td
                          key={key}
                          className="px-3 py-1"
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            handleCellClick(f.id, key, f.properties[key]);
                          }}
                        >
                          {editingCell?.featureId === f.id &&
                          editingCell?.key === key ? (
                            <Input
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={handleCellSave}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleCellSave();
                                if (e.key === "Escape") setEditingCell(null);
                              }}
                              className="h-5 text-xs"
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            String(f.properties[key] ?? "")
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  {features.length === 0
                    ? "No features in this layer."
                    : "No matching features."}
                </p>
              )}
            </div>
          </ScrollArea>
        </>
      )}

      {/* Schema Management Dialog */}
      <Dialog open={schemaOpen} onOpenChange={setSchemaOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage Columns - {activeLayer?.name}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            {/* Existing Columns */}
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Existing Columns</h4>
              {propKeys.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No columns defined yet.
                </p>
              ) : (
                <div className="space-y-1">
                  {propKeys.map((key) => (
                    <div
                      key={key}
                      className="flex items-center justify-between rounded border px-3 py-2"
                    >
                      <span className="text-sm">{key}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-destructive"
                        onClick={() => handleRemoveColumn(key)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add New Column */}
            <div className="space-y-2 border-t pt-4">
              <h4 className="text-sm font-medium">Add New Column</h4>
              <div className="flex gap-2">
                <Input
                  placeholder="Column name"
                  value={newColumnName}
                  onChange={(e) => setNewColumnName(e.target.value)}
                  className="flex-1"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddColumn();
                  }}
                />
                <select
                  value={newColumnType}
                  onChange={(e) =>
                    setNewColumnType(e.target.value as ColumnSchema["type"])
                  }
                  className="h-9 rounded border border-input bg-transparent px-2 text-sm"
                >
                  {COLUMN_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <Button onClick={handleAddColumn} className="w-full">
                <Plus className="mr-2 h-4 w-4" />
                Add Column
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSchemaOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
