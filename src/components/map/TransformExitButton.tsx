import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Move, RotateCw, Maximize2 } from "lucide-react";

interface TransformExitButtonProps {
  onExit: () => void;
  mode: "rotate" | "scale" | "move" | null;
}

export function TransformExitButton({
  onExit,
  mode,
}: TransformExitButtonProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(!!mode);
  }, [mode]);

  if (!isVisible || !mode) return null;

  const modeConfig = {
    rotate: {
      icon: RotateCw,
      label: "Rotating",
      color: "bg-blue-500 hover:bg-blue-600",
    },
    scale: {
      icon: Maximize2,
      label: "Scaling",
      color: "bg-purple-500 hover:bg-purple-600",
    },
    move: {
      icon: Move,
      label: "Moving",
      color: "bg-green-500 hover:bg-green-600",
    },
  };

  const config = modeConfig[mode];
  const Icon = config.icon;

  return (
    <div className="pointer-events-auto absolute left-1/2 top-4 z-50 -translate-x-1/2 animate-in fade-in slide-in-from-top-2 duration-200">
      <Button
        onClick={onExit}
        className={`${config.color} gap-2 px-4 py-2 text-white shadow-lg`}
        size="sm"
      >
        <Icon className="h-4 w-4" />
        <span className="text-xs font-medium">{config.label} Mode</span>
        <span className="mx-1 text-white/60">|</span>
        <span className="text-xs">Enter to save, ESC to cancel</span>
      </Button>
    </div>
  );
}
