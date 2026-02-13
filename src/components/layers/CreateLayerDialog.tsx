import { useState } from 'react'
import { Plus } from 'lucide-react'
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

export function CreateLayerDialog() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [layerType, setLayerType] = useState<'vector' | 'wms' | 'xyz' | 'group'>('vector')
  const [geometryType, setGeometryType] = useState('any')
  const [sourceUrl, setSourceUrl] = useState('')
  const [wmsLayers, setWmsLayers] = useState('')
  const [parentId, setParentId] = useState<number | null>(null)
  const { createLayer, setActiveLayer, layers } = useLayerStore()

  const groupLayers = layers.filter((l) => l.layer_type === 'group')

  const handleCreate = async () => {
    if (!name.trim()) return
    if ((layerType === 'wms' || layerType === 'xyz') && !sourceUrl.trim()) return

    const layer = await createLayer(name.trim(), {
      layer_type: layerType,
      geometry_type: layerType === 'vector' ? geometryType : 'any',
      source_url: layerType !== 'vector' && layerType !== 'group' ? sourceUrl.trim() : undefined,
      wms_layers: layerType === 'wms' ? wmsLayers.trim() : undefined,
      parent_id: layerType !== 'group' ? parentId : undefined,
    })
    if (layerType !== 'group') {
      setActiveLayer(layer.id)
    }
    setName('')
    setLayerType('vector')
    setGeometryType('any')
    setSourceUrl('')
    setWmsLayers('')
    setParentId(null)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
          <Plus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Create Layer</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3 py-2">
          <Input
            placeholder="Layer name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreate()
            }}
            autoFocus
          />
          <select
            value={layerType}
            onChange={(e) => setLayerType(e.target.value as 'vector' | 'wms' | 'xyz' | 'group')}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
          >
            <option value="vector">Vector</option>
            <option value="wms">WMS</option>
            <option value="xyz">XYZ Tiles</option>
            <option value="group">Group (Folder)</option>
          </select>

          {layerType === 'vector' && (
            <select
              value={geometryType}
              onChange={(e) => setGeometryType(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
            >
              <option value="any">Any Geometry</option>
              <option value="Point">Point</option>
              <option value="LineString">LineString</option>
              <option value="Polygon">Polygon</option>
            </select>
          )}

          {(layerType === 'wms' || layerType === 'xyz') && (
            <Input
              placeholder={layerType === 'wms' ? 'WMS URL (e.g. https://server/wms)' : 'XYZ URL (e.g. https://.../{z}/{x}/{y}.png)'}
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
            />
          )}

          {layerType === 'wms' && (
            <Input
              placeholder="WMS Layers (e.g. layer1,layer2)"
              value={wmsLayers}
              onChange={(e) => setWmsLayers(e.target.value)}
            />
          )}

          {layerType !== 'group' && groupLayers.length > 0 && (
            <select
              value={parentId ?? ''}
              onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : null)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
            >
              <option value="">No group (top-level)</option>
              {groupLayers.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          )}
        </div>
        <DialogFooter>
          <Button
            onClick={handleCreate}
            disabled={!name.trim() || ((layerType === 'wms' || layerType === 'xyz') && !sourceUrl.trim())}
          >
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
