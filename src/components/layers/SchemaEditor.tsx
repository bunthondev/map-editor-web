import { useState } from 'react'
import { Plus, Trash2, Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog'
import { useLayerStore } from '@/stores/layerStore'
import type { Layer, ColumnSchema } from '@/types'

const COLUMN_TYPES: ColumnSchema['type'][] = ['string', 'integer', 'float', 'boolean', 'date', 'enum']

interface SchemaEditorProps {
  layer: Layer
}

export function SchemaEditor({ layer }: SchemaEditorProps) {
  const { updateLayer } = useLayerStore()
  const [open, setOpen] = useState(false)
  const [columns, setColumns] = useState<ColumnSchema[]>(layer.schema ?? [])
  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState<ColumnSchema['type']>('string')

  const handleAdd = () => {
    if (!newName.trim()) return
    if (columns.some((c) => c.name === newName.trim())) return
    setColumns([...columns, { name: newName.trim(), type: newType }])
    setNewName('')
    setNewType('string')
  }

  const handleRemove = (name: string) => {
    setColumns(columns.filter((c) => c.name !== name))
  }

  const handleChangeType = (name: string, type: ColumnSchema['type']) => {
    setColumns(columns.map((c) => (c.name === name ? { ...c, type } : c)))
  }

  const handleSave = () => {
    updateLayer(layer.id, { schema: columns.length > 0 ? columns : null } as Partial<Layer>)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setColumns(layer.schema ?? []) }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={(e) => e.stopPropagation()} title="Schema">
          <Settings2 className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Schema: {layer.name}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2 py-2">
          {columns.length === 0 && (
            <p className="text-xs text-muted-foreground">No columns defined. Add one below.</p>
          )}
          {columns.map((col) => (
            <div key={col.name} className="flex items-center gap-2">
              <span className="flex-1 text-sm">{col.name}</span>
              <select
                value={col.type}
                onChange={(e) => handleChangeType(col.name, e.target.value as ColumnSchema['type'])}
                className="h-7 rounded border border-input bg-transparent px-2 text-xs"
              >
                {COLUMN_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-destructive"
                onClick={() => handleRemove(col.name)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}

          <div className="mt-2 flex items-center gap-2 border-t pt-2">
            <Input
              placeholder="Column name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="h-7 flex-1 text-xs"
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd() }}
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as ColumnSchema['type'])}
              className="h-7 rounded border border-input bg-transparent px-2 text-xs"
            >
              {COLUMN_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <Button variant="outline" size="sm" className="h-7" onClick={handleAdd}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button size="sm" onClick={handleSave}>Save Schema</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
