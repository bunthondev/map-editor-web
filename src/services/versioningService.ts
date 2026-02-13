import apiClient from "@/api/client";
import type { GeoJSONFeature, GeoJSONGeometry } from "@/types";

export interface Version {
  id: number;
  feature_id: number;
  user_id: number;
  version_number: number;
  geometry: GeoJSONGeometry | null;
  properties: Record<string, unknown> | null;
  change_description: string | null;
  created_at: string;
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface VersionResponse {
  data: Version[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface VersionComparison {
  version_1: number;
  version_2: number;
  geometry_changed: boolean;
  properties_changed: boolean;
  properties_diff: Record<
    string,
    {
      old: unknown;
      new: unknown;
    }
  >;
}

export interface RestoreResponse {
  message: string;
  feature: GeoJSONFeature;
}

class VersioningService {
  /**
   * Get all versions for a feature
   */
  async getVersions(
    featureId: number,
    perPage: number = 20,
  ): Promise<VersionResponse> {
    const { data } = await apiClient.get<VersionResponse>(
      `/features/${featureId}/versions?per_page=${perPage}`,
    );
    return data;
  }

  /**
   * Get a specific version by ID
   */
  async getVersion(id: number): Promise<Version> {
    const { data } = await apiClient.get<Version>(`/versions/${id}`);
    return data;
  }

  /**
   * Get feature at a specific version number
   */
  async getFeatureAtVersion(
    featureId: number,
    versionNumber: number,
  ): Promise<GeoJSONFeature> {
    const { data } = await apiClient.get<GeoJSONFeature>(
      `/features/${featureId}/versions/${versionNumber}`,
    );
    return data;
  }

  /**
   * Restore a feature to a specific version
   */
  async restoreVersion(id: number): Promise<RestoreResponse> {
    const { data } = await apiClient.post<RestoreResponse>(
      `/versions/${id}/restore`,
    );
    return data;
  }

  /**
   * Compare two versions
   */
  async compareVersions(
    versionId1: number,
    versionId2: number,
  ): Promise<VersionComparison> {
    const { data } = await apiClient.post<VersionComparison>(
      "/versions/compare",
      {
        version_id_1: versionId1,
        version_id_2: versionId2,
      },
    );
    return data;
  }
}

export const versioningService = new VersioningService();
