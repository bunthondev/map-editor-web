import { LayerPanel } from "@/components/layers/LayerPanel";

export function Sidebar() {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-3 py-2">
        <h1 className="text-sm font-bold">DevKH Map Tools</h1>
      </div>
      <div className="flex-1 overflow-hidden">
        <LayerPanel />
      </div>
    </div>
  );
}
