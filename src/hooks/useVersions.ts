import { useState, useCallback } from "react";
import {
  versioningService,
  type Version,
  type VersionComparison,
} from "@/services";
import type { GeoJSONFeature } from "@/types";

interface UseVersionsReturn {
  versions: Version[];
  loading: boolean;
  error: string | null;
  fetchVersions: (featureId: number) => Promise<void>;
  restoreVersion: (versionId: number) => Promise<GeoJSONFeature | null>;
  compareVersions: (
    versionId1: number,
    versionId2: number,
  ) => Promise<VersionComparison | null>;
  getFeatureAtVersion: (
    featureId: number,
    versionNumber: number,
  ) => Promise<GeoJSONFeature | null>;
}

export function useVersions(): UseVersionsReturn {
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchVersions = useCallback(async (featureId: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await versioningService.getVersions(featureId);
      setVersions(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch versions");
    } finally {
      setLoading(false);
    }
  }, []);

  const restoreVersion = useCallback(
    async (versionId: number): Promise<GeoJSONFeature | null> => {
      setLoading(true);
      setError(null);
      try {
        const response = await versioningService.restoreVersion(versionId);
        // Refresh versions after restore
        if (response.feature.properties?._id) {
          const versionsResponse = await versioningService.getVersions(
            response.feature.properties._id as number,
          );
          setVersions(versionsResponse.data);
        }
        return response.feature;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to restore version",
        );
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const compareVersions = useCallback(
    async (
      versionId1: number,
      versionId2: number,
    ): Promise<VersionComparison | null> => {
      setLoading(true);
      setError(null);
      try {
        const comparison = await versioningService.compareVersions(
          versionId1,
          versionId2,
        );
        return comparison;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to compare versions",
        );
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const getFeatureAtVersion = useCallback(
    async (
      featureId: number,
      versionNumber: number,
    ): Promise<GeoJSONFeature | null> => {
      setLoading(true);
      setError(null);
      try {
        const feature = await versioningService.getFeatureAtVersion(
          featureId,
          versionNumber,
        );
        return feature;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to get feature at version",
        );
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return {
    versions,
    loading,
    error,
    fetchVersions,
    restoreVersion,
    compareVersions,
    getFeatureAtVersion,
  };
}
