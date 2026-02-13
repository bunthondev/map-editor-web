import { useState, useCallback } from "react";
import { auditService, type AuditLog, type AuditSummary } from "@/services";

interface UseAuditLogsReturn {
  logs: AuditLog[];
  loading: boolean;
  error: string | null;
  fetchLogs: (params?: {
    entity_type?: "feature" | "layer";
    entity_id?: number;
    page?: number;
    per_page?: number;
  }) => Promise<void>;
  fetchFeatureLogs: (featureId: number) => Promise<void>;
  fetchLayerLogs: (layerId: number) => Promise<void>;
}

export function useAuditLogs(): UseAuditLogsReturn {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async (params = {}) => {
    setLoading(true);
    setError(null);
    try {
      const response = await auditService.getLogs(params);
      setLogs(response.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch audit logs",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchFeatureLogs = useCallback(async (featureId: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await auditService.getFeatureLogs(featureId);
      setLogs(response.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch feature logs",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLayerLogs = useCallback(async (layerId: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await auditService.getLayerLogs(layerId);
      setLogs(response.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch layer logs",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    logs,
    loading,
    error,
    fetchLogs,
    fetchFeatureLogs,
    fetchLayerLogs,
  };
}

interface UseAuditSummaryReturn {
  summary: AuditSummary | null;
  loading: boolean;
  error: string | null;
  fetchSummary: () => Promise<void>;
}

export function useAuditSummary(): UseAuditSummaryReturn {
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await auditService.getSummary();
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch audit summary",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    summary,
    loading,
    error,
    fetchSummary,
  };
}
