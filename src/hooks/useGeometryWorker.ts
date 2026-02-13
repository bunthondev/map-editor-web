import { useRef, useCallback, useEffect } from "react";
import type { Feature, FeatureCollection } from "geojson";

type GeometryOperation =
  | "buffer"
  | "union"
  | "difference"
  | "intersection"
  | "simplify"
  | "validate";

interface WorkerRequest {
  id: string;
  operation: GeometryOperation;
  features: Feature[];
  params?: Record<string, unknown>;
}

interface WorkerResponse {
  id: string;
  success: boolean;
  result?: Feature | FeatureCollection | boolean | null;
  error?: string;
}

type ResolveCallback = (value: WorkerResponse["result"]) => void;

export function useGeometryWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef<Map<string, ResolveCallback>>(new Map());
  const idCounterRef = useRef(0);

  // Initialize worker
  useEffect(() => {
    // Create worker from the worker file
    const worker = new Worker(
      new URL("../workers/geometry.worker.ts", import.meta.url),
      {
        type: "module",
      },
    );

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const { id, success, result, error } = event.data;
      const resolve = pendingRef.current.get(id);

      if (resolve) {
        if (success) {
          resolve(result);
        } else {
          console.error("Geometry worker error:", error);
          resolve(null);
        }
        pendingRef.current.delete(id);
      }
    };

    worker.onerror = (error) => {
      console.error("Worker error:", error);
    };

    workerRef.current = worker;

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const execute = useCallback(
    (
      operation: GeometryOperation,
      features: Feature[],
      params?: Record<string, unknown>,
    ): Promise<WorkerResponse["result"]> => {
      return new Promise((resolve) => {
        if (!workerRef.current) {
          console.error("Worker not initialized");
          resolve(null);
          return;
        }

        const id = `geom_${++idCounterRef.current}`;
        pendingRef.current.set(id, resolve);

        const request: WorkerRequest = {
          id,
          operation,
          features,
          params,
        };

        workerRef.current.postMessage(request);
      });
    },
    [],
  );

  const buffer = useCallback(
    (
      feature: Feature,
      distance: number,
      units: import("@turf/turf").Units = "meters",
    ) => {
      return execute("buffer", [feature], {
        distance,
        units,
      }) as Promise<Feature | null>;
    },
    [execute],
  );

  const union = useCallback(
    (features: Feature[]) => {
      return execute("union", features) as Promise<Feature | null>;
    },
    [execute],
  );

  const difference = useCallback(
    (feature1: Feature, feature2: Feature) => {
      return execute("difference", [
        feature1,
        feature2,
      ]) as Promise<Feature | null>;
    },
    [execute],
  );

  const intersection = useCallback(
    (feature1: Feature, feature2: Feature) => {
      return execute("intersection", [
        feature1,
        feature2,
      ]) as Promise<Feature | null>;
    },
    [execute],
  );

  const simplify = useCallback(
    (features: Feature[], tolerance: number, highQuality = true) => {
      return execute("simplify", features, {
        tolerance,
        highQuality,
      }) as Promise<FeatureCollection>;
    },
    [execute],
  );

  const validate = useCallback(
    (features: Feature[]) => {
      return execute("validate", features) as Promise<boolean>;
    },
    [execute],
  );

  return {
    buffer,
    union,
    difference,
    intersection,
    simplify,
    validate,
    execute,
    isReady: !!workerRef.current,
  };
}
