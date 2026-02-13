import { useEffect, useState } from "react";
import { Wifi, WifiOff, Cloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { offlineService } from "@/services/offlineService";

export function OfflineStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Update pending count periodically
    const interval = setInterval(async () => {
      const count = await offlineService.getPendingChangesCount();
      setPendingCount(count);
    }, 5000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await offlineService.syncChanges();
      const count = await offlineService.getPendingChangesCount();
      setPendingCount(count);
    } catch (error) {
      console.error("Sync failed:", error);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          {isOnline ? (
            <Wifi className="h-4 w-4 text-green-500" />
          ) : (
            <WifiOff className="h-4 w-4 text-red-500" />
          )}
          {pendingCount > 0 && (
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-yellow-500 text-[10px] text-white">
              {pendingCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <>
                <Wifi className="h-4 w-4 text-green-500" />
                <span>Online</span>
              </>
            ) : (
              <>
                <WifiOff className="h-4 w-4 text-red-500" />
                <span>Offline Mode</span>
              </>
            )}
          </div>

          {pendingCount > 0 && (
            <div className="text-sm text-muted-foreground">
              {pendingCount} pending change{pendingCount !== 1 ? "s" : ""} to
              sync
            </div>
          )}

          {isOnline && pendingCount > 0 && (
            <Button
              onClick={handleSync}
              disabled={isSyncing}
              size="sm"
              className="w-full gap-2"
            >
              <Cloud className="h-4 w-4" />
              {isSyncing ? "Syncing..." : "Sync Now"}
            </Button>
          )}

          {!isOnline && (
            <div className="text-xs text-muted-foreground">
              Changes will be synced when you reconnect
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
