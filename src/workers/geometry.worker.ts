/// <reference lib="webworker" />

import type {
  Feature,
  FeatureCollection,
  Polygon,
  MultiPolygon,
} from "geojson";

interface WorkerMessage {
  id: string;
  operation:
    | "buffer"
    | "union"
    | "difference"
    | "intersection"
    | "simplify"
    | "validate";
  features: Feature[];
  params?: Record<string, unknown>;
}

interface WorkerResponse {
  id: string;
  success: boolean;
  result?: Feature | FeatureCollection | boolean | null;
  error?: string;
}

// Dynamically import turf to avoid bundling issues
let turfModule: typeof import("@turf/turf") | null = null;

async function loadTurf() {
  if (!turfModule) {
    turfModule = await import("@turf/turf");
  }
  return turfModule;
}

// Handle messages from main thread
self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const { id, operation, features, params } = event.data;

  try {
    await loadTurf();
    if (!turfModule) throw new Error("Failed to load turf.js");

    let result: WorkerResponse["result"];

    switch (operation) {
      case "buffer":
        result = performBuffer(features, params);
        break;
      case "union":
        result = performUnion(features);
        break;
      case "difference":
        result = performDifference(features);
        break;
      case "intersection":
        result = performIntersection(features);
        break;
      case "simplify":
        result = performSimplify(features, params);
        break;
      case "validate":
        result = performValidate(features);
        break;
      default:
        throw new Error(`Unknown operation: ${operation}`);
    }

    const response: WorkerResponse = {
      id,
      success: true,
      result,
    };
    self.postMessage(response);
  } catch (error) {
    const response: WorkerResponse = {
      id,
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
    self.postMessage(response);
  }
};

function performBuffer(
  features: Feature[],
  params?: Record<string, unknown>,
): Feature | null {
  if (features.length === 0 || !turfModule) return null;

  const distance = (params?.distance as number) || 100; // meters
  const units = (params?.units as import("@turf/turf").Units) || "meters";

  const feature = features[0];
  const buffered = turfModule.buffer(feature, distance, { units });

  if (!buffered) return null;

  return {
    type: "Feature",
    geometry: buffered.geometry,
    properties: {
      ...feature.properties,
      _source: "buffer",
      _distance: distance,
    },
  };
}

function performUnion(features: Feature[]): Feature | null {
  if (features.length < 2 || !turfModule) {
    return features[0] || null;
  }

  // Filter to only polygon features for union
  const polygonFeatures = features.filter(
    (f): f is Feature<Polygon | MultiPolygon> =>
      f.geometry?.type === "Polygon" || f.geometry?.type === "MultiPolygon",
  );

  if (polygonFeatures.length < 2) return polygonFeatures[0] || null;

  // Create feature collection and union all
  const fc = turfModule.featureCollection(polygonFeatures);
  const result = turfModule.union(fc);

  if (!result) return null;

  return {
    type: "Feature",
    geometry: result.geometry,
    properties: {
      _source: "union",
      _source_count: polygonFeatures.length,
    },
  };
}

function performDifference(features: Feature[]): Feature | null {
  if (features.length < 2 || !turfModule) {
    return features[0] || null;
  }

  // Filter to only polygon features
  const polygonFeatures = features
    .slice(0, 2)
    .filter(
      (f): f is Feature<Polygon | MultiPolygon> =>
        f.geometry?.type === "Polygon" || f.geometry?.type === "MultiPolygon",
    );

  if (polygonFeatures.length < 2) return polygonFeatures[0] || null;

  // turf.difference takes a feature collection
  const fc = turfModule.featureCollection(polygonFeatures);
  const result = turfModule.difference(fc);
  if (!result) return null;

  return {
    type: "Feature",
    geometry: result.geometry,
    properties: {
      _source: "difference",
      _source_ids: [features[0].id, features[1].id],
    },
  };
}

function performIntersection(features: Feature[]): Feature | null {
  if (features.length < 2 || !turfModule) {
    return features[0] || null;
  }

  // Filter to only polygon features
  const polygonFeatures = features
    .slice(0, 2)
    .filter(
      (f): f is Feature<Polygon | MultiPolygon> =>
        f.geometry?.type === "Polygon" || f.geometry?.type === "MultiPolygon",
    );

  if (polygonFeatures.length < 2) return polygonFeatures[0] || null;

  // turf.intersect takes a feature collection
  const fc = turfModule.featureCollection(polygonFeatures);
  const result = turfModule.intersect(fc);
  if (!result) return null;

  return {
    type: "Feature",
    geometry: result.geometry,
    properties: {
      _source: "intersection",
      _source_ids: [features[0].id, features[1].id],
    },
  };
}

function performSimplify(
  features: Feature[],
  params?: Record<string, unknown>,
): FeatureCollection {
  const turf = turfModule;
  if (!turf) {
    return { type: "FeatureCollection", features: [] };
  }

  const tolerance = (params?.tolerance as number) || 0.001;
  const highQuality = (params?.highQuality as boolean) ?? true;

  const simplified = features.map((feature) => {
    const simplifiedFeature = turf.simplify(feature, {
      tolerance,
      highQuality,
    });
    return {
      ...simplifiedFeature,
      properties: {
        ...simplifiedFeature.properties,
        _source: "simplify",
        _tolerance: tolerance,
      },
    };
  });

  return {
    type: "FeatureCollection",
    features: simplified,
  };
}

function performValidate(features: Feature[]): boolean {
  const turf = turfModule;
  if (!turf) return false;

  return features.every((feature) => {
    try {
      // Check if geometry is valid by attempting operations
      const area = turf.area(feature);
      const bbox = turf.bbox(feature);
      return area >= 0 && bbox.every((v) => isFinite(v));
    } catch {
      return false;
    }
  });
}

export {};
