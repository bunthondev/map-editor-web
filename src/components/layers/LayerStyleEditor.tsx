import { useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Slider } from '@/components/ui/slider'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Palette } from 'lucide-react'
import { useLayerStore } from '@/stores/layerStore'
import type { Layer } from '@/types'

const PRESET_COLORS = [
  '#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#6366f1', '#14b8a6',
]

interface LayerStyleEditorProps {
  layer: Layer
}

export function LayerStyleEditor({ layer }: LayerStyleEditorProps) {
  const { updateLayer } = useLayerStore()
  const style = layer.style ?? {}

  const [, setFillColor] = useState(style.fill_color ?? 'rgba(59, 130, 246, 0.2)')
  const [strokeColor, setStrokeColor] = useState(style.stroke_color ?? '#3b82f6')
  const [strokeWidth, setStrokeWidth] = useState(style.stroke_width ?? 2)
  const [opacity, setOpacity] = useState(style.opacity ?? 0.2)
  const [labelProperty, setLabelProperty] = useState(style.label_property ?? '')

  const apply = () => {
    const r = parseInt(strokeColor.slice(1, 3), 16)
    const g = parseInt(strokeColor.slice(3, 5), 16)
    const b = parseInt(strokeColor.slice(5, 7), 16)
    const computedFill = `rgba(${r}, ${g}, ${b}, ${opacity})`
    setFillColor(computedFill)

    updateLayer(layer.id, {
      style: {
        fill_color: computedFill,
        stroke_color: strokeColor,
        stroke_width: strokeWidth,
        opacity,
        label_property: labelProperty.trim() || undefined,
      },
    })
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={(e) => e.stopPropagation()}>
          <Palette className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64" align="start" side="right" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium">Layer Style</span>

          <div>
            <span className="text-xs text-muted-foreground">Color</span>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  className={`h-6 w-6 rounded-full border-2 ${strokeColor === c ? 'border-foreground' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setStrokeColor(c)}
                />
              ))}
              <Input
                type="color"
                value={strokeColor}
                onChange={(e) => setStrokeColor(e.target.value)}
                className="h-6 w-6 cursor-pointer rounded-full border-0 p-0"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Stroke Width</span>
              <span className="text-xs">{strokeWidth}px</span>
            </div>
            <Slider
              value={[strokeWidth]}
              onValueChange={([v]) => setStrokeWidth(v)}
              min={1}
              max={10}
              step={1}
              className="mt-1"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Fill Opacity</span>
              <span className="text-xs">{Math.round(opacity * 100)}%</span>
            </div>
            <Slider
              value={[opacity]}
              onValueChange={([v]) => setOpacity(v)}
              min={0}
              max={1}
              step={0.05}
              className="mt-1"
            />
          </div>

          <div>
            <span className="text-xs text-muted-foreground">Label Property</span>
            <Input
              placeholder="e.g. name, type"
              value={labelProperty}
              onChange={(e) => setLabelProperty(e.target.value)}
              className="mt-1 h-7 text-xs"
            />
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              Feature property to display as label
            </p>
          </div>

          <Button size="sm" onClick={apply}>Apply</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
