import { useEffect } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useLayerStore } from "@/stores/layerStore";
import { LayerItem } from "./LayerItem";
import { LayerGroupItem } from "./LayerGroupItem";
import { CreateLayerDialog } from "./CreateLayerDialog";
import { ScrollArea } from "@/components/ui/scroll-area";

export function LayerPanel() {
  const {
    layers,
    fetchLayers,
    activeLayerId,
    setActiveLayer,
    reorderLayers,
    updateLayer,
  } = useLayerStore();

  useEffect(() => {
    fetchLayers();
  }, [fetchLayers]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Build group structure: top-level = layers with no parent_id
  const topLevel = layers.filter((l) => !l.parent_id);
  const childrenOf = (parentId: number) =>
    layers.filter((l) => l.parent_id === parentId);

  // Flat list of all IDs for DnD (groups first, then their children)
  const flatIds: number[] = [];
  for (const layer of topLevel) {
    flatIds.push(layer.id);
    if (layer.layer_type === "group") {
      for (const child of childrenOf(layer.id)) {
        flatIds.push(child.id);
      }
    }
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = active.id as number;
    const overId = over.id as number;
    const activeLayer = layers.find((l) => l.id === activeId);
    const overLayer = layers.find((l) => l.id === overId);

    if (!activeLayer || !overLayer) return;

    // Check if dropping onto a group
    if (overLayer.layer_type === "group") {
      // Move active layer into the group
      if (activeLayer.parent_id !== overId) {
        updateLayer(activeId, { parent_id: overId });
      }
      return;
    }

    // Check if dropping a child layer onto another layer in the same group or root
    const oldIndex = flatIds.indexOf(activeId);
    const newIndex = flatIds.indexOf(overId);
    if (oldIndex === -1 || newIndex === -1) return;

    // If moving from one group to another (different parent)
    if (activeLayer.parent_id !== overLayer.parent_id) {
      // Determine new parent based on position
      // If dropping after a group, move to root
      // If dropping after a layer in a group, move to that group
      const newParentId = overLayer.parent_id;
      updateLayer(activeId, { parent_id: newParentId });
    }

    const reordered = [...flatIds];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);

    reorderLayers(reordered);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b p-3">
        <h2 className="text-sm font-semibold">Layers</h2>
        <CreateLayerDialog />
      </div>
      <ScrollArea className="flex-1">
        <div className="p-1">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={flatIds}
              strategy={verticalListSortingStrategy}
            >
              {topLevel.map((layer) =>
                layer.layer_type === "group" ? (
                  <LayerGroupItem
                    key={layer.id}
                    group={layer}
                    children={childrenOf(layer.id)}
                    activeLayerId={activeLayerId}
                    onSelect={setActiveLayer}
                  />
                ) : (
                  <LayerItem
                    key={layer.id}
                    layer={layer}
                    isActive={layer.id === activeLayerId}
                    onSelect={() => setActiveLayer(layer.id)}
                  />
                ),
              )}
            </SortableContext>
          </DndContext>
          {layers.length === 0 && (
            <p className="p-3 text-center text-xs text-muted-foreground">
              No layers yet. Create one to start.
            </p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
