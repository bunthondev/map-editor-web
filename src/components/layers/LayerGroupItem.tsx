import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronRight, ChevronDown, Eye, EyeOff, Trash2, Pencil, GripVertical, FolderOpen, Folder } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { useLayerStore } from '@/stores/layerStore'
import { LayerItem } from './LayerItem'
import type { Layer } from '@/types'

interface LayerGroupItemProps {
  group: Layer
  children: Layer[]
  activeLayerId: number | null
  onSelect: (id: number) => void
}

export function LayerGroupItem({ group, children, activeLayerId, onSelect }: LayerGroupItemProps) {
  const { updateLayer, deleteLayer } = useLayerStore()
  const [collapsed, setCollapsed] = useState(false)
  const [isRenaming, setIsRenaming] = useState(false)
  const [newName, setNewName] = useState(group.name)

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: group.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const handleToggleVisibility = (e: React.MouseEvent) => {
    e.stopPropagation()
    const newVisible = !group.visible
    updateLayer(group.id, { visible: newVisible })
    // Also toggle children visibility
    for (const child of children) {
      updateLayer(child.id, { visible: newVisible })
    }
  }

  const handleRename = () => {
    if (newName.trim() && newName !== group.name) {
      updateLayer(group.id, { name: newName.trim() })
    }
    setIsRenaming(false)
  }

  const handleDelete = () => {
    // Unparent children first, then delete group
    for (const child of children) {
      updateLayer(child.id, { parent_id: null } as Partial<Layer>)
    }
    deleteLayer(group.id)
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <div ref={setNodeRef} style={style}>
          <div
            className="flex cursor-pointer items-center gap-1 rounded-md px-1 py-1.5 text-sm hover:bg-muted"
            onClick={() => setCollapsed(!collapsed)}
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
              {group.visible ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
              )}
            </Button>

            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            )}

            {collapsed ? (
              <Folder className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
            )}

            {isRenaming ? (
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onBlur={handleRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRename()
                  if (e.key === 'Escape') setIsRenaming(false)
                }}
                className="h-6 text-sm"
                autoFocus
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className={`flex-1 truncate font-medium ${!group.visible ? 'text-muted-foreground' : ''}`}>
                {group.name}
              </span>
            )}

            <span className="text-[10px] text-muted-foreground">
              {children.length}
            </span>
          </div>

          {!collapsed && (
            <div className="ml-4 border-l pl-1">
              {children.map((child) => (
                <LayerItem
                  key={child.id}
                  layer={child}
                  isActive={child.id === activeLayerId}
                  onSelect={() => onSelect(child.id)}
                />
              ))}
              {children.length === 0 && (
                <p className="px-2 py-1 text-[10px] text-muted-foreground">
                  Empty group
                </p>
              )}
            </div>
          )}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem
          onClick={() => {
            setNewName(group.name)
            setIsRenaming(true)
          }}
        >
          <Pencil className="mr-2 h-4 w-4" />
          Rename Group
        </ContextMenuItem>
        <ContextMenuItem onClick={handleDelete} className="text-destructive">
          <Trash2 className="mr-2 h-4 w-4" />
          Delete Group
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
