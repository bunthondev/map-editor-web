import apiClient from "@/api/client";

export interface AuditLog {
  id: number;
  user_id: number;
  action: "create" | "update" | "delete" | "export" | "import";
  entity_type: "feature" | "layer";
  entity_id: number;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string;
  user_agent: string;
  created_at: string;
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface AuditLogFilters {
  entity_type?: "feature" | "layer";
  entity_id?: number;
  action?: "create" | "update" | "delete" | "export" | "import";
  user_id?: number;
  from?: string;
  to?: string;
  per_page?: number;
  page?: number;
}

export interface AuditLogResponse {
  data: AuditLog[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface AuditSummary {
  today: {
    total: number;
    creates: number;
    updates: number;
    deletes: number;
  };
  week: {
    total: number;
    creates: number;
    updates: number;
    deletes: number;
  };
  month: {
    total: number;
    creates: number;
    updates: number;
    deletes: number;
  };
  by_entity: Array<{
    entity_type: string;
    count: number;
  }>;
}

class AuditService {
  /**
   * Get all audit logs with optional filters
   */
  async getLogs(filters: AuditLogFilters = {}): Promise<AuditLogResponse> {
    const params = new URLSearchParams();

    if (filters.entity_type) params.append("entity_type", filters.entity_type);
    if (filters.entity_id)
      params.append("entity_id", String(filters.entity_id));
    if (filters.action) params.append("action", filters.action);
    if (filters.user_id) params.append("user_id", String(filters.user_id));
    if (filters.from) params.append("from", filters.from);
    if (filters.to) params.append("to", filters.to);
    if (filters.per_page) params.append("per_page", String(filters.per_page));
    if (filters.page) params.append("page", String(filters.page));

    const { data } = await apiClient.get<AuditLogResponse>(
      `/audit-logs?${params.toString()}`,
    );
    return data;
  }

  /**
   * Get a single audit log by ID
   */
  async getLog(id: number): Promise<AuditLog> {
    const { data } = await apiClient.get<AuditLog>(`/audit-logs/${id}`);
    return data;
  }

  /**
   * Get audit logs for a specific feature
   */
  async getFeatureLogs(
    featureId: number,
    perPage: number = 50,
  ): Promise<AuditLogResponse> {
    const { data } = await apiClient.get<AuditLogResponse>(
      `/features/${featureId}/audit-logs?per_page=${perPage}`,
    );
    return data;
  }

  /**
   * Get audit logs for a specific layer
   */
  async getLayerLogs(
    layerId: number,
    perPage: number = 50,
  ): Promise<AuditLogResponse> {
    const { data } = await apiClient.get<AuditLogResponse>(
      `/layers/${layerId}/audit-logs?per_page=${perPage}`,
    );
    return data;
  }

  /**
   * Get audit summary statistics
   */
  async getSummary(): Promise<AuditSummary> {
    const { data } = await apiClient.get<AuditSummary>("/audit-logs/summary");
    return data;
  }
}

export const auditService = new AuditService();
