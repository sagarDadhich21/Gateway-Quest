import { useEffect, useMemo, useState } from "react";
import { useIsSuperAdmin } from "../../auth/useIsSuperAdmin";
import { extractErrorMessage } from "../../api/client";
import { listApiLogs } from "../../api/gqApi";
import { ApiLogResponse } from "../../api/types";
import { DataTable, DataTableColumn } from "../../components/DataTable";
import { PageHeader } from "../../components/PageHeader";
import { Pill, PillTone } from "../../components/Pill";
import { formatDateTime } from "../bookings/revisionCells";

type Severity = "success" | "warning" | "error" | "other";
type SeverityFilter = "all" | Severity;
type ServiceFilter = "all" | string;

function severityOf(status: number): Severity {
  if (status >= 500) return "error";
  if (status >= 400) return "warning";
  if (status >= 200 && status < 300) return "success";
  return "other";
}

function statusTone(status: number): PillTone {
  const severity = severityOf(status);
  if (severity === "error") return "error";
  if (severity === "warning") return "warning";
  if (severity === "success") return "success";
  return "neutral";
}

const SERVICE_LABEL: Record<string, string> = {
  channex: "Channex",
  bq: "BQ",
  aq: "AQ",
  pricing_service: "Pricing Service",
};

function serviceLabel(service: string): string {
  return SERVICE_LABEL[service] ?? service;
}

/** gq_api_log - every outbound call GQ makes to any upstream (Channex, BQ, AQ, pricing-service - see backend's clients/apiLogging.ts): service, method, endpoint, status, latency. No request/response bodies - a latency/status audit, not payload-content debugging. Not property-scoped, admin only. */
export function ApiLogs() {
  const isSuperAdmin = useIsSuperAdmin();
  const [rows, setRows] = useState<ApiLogResponse[]>([]);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setError(null);
    listApiLogs()
      .then(setRows)
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [isSuperAdmin]);

  const counts = useMemo(() => {
    const result: Record<Severity, number> = { success: 0, warning: 0, error: 0, other: 0 };
    for (const row of rows) {
      result[severityOf(row.httpStatus)] += 1;
    }
    return result;
  }, [rows]);

  const serviceCounts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const row of rows) {
      result[row.service] = (result[row.service] ?? 0) + 1;
    }
    return result;
  }, [rows]);

  const services = useMemo(() => Object.keys(serviceCounts).sort(), [serviceCounts]);

  const visibleRows = rows
    .filter((r) => serviceFilter === "all" || r.service === serviceFilter)
    .filter((r) => severityFilter === "all" || severityOf(r.httpStatus) === severityFilter);

  const columns: DataTableColumn<ApiLogResponse>[] = [
    { key: "service", label: "Service", render: (l) => <Pill label={serviceLabel(l.service)} tone="neutral" /> },
    { key: "method", label: "Method", render: (l) => <code>{l.method}</code> },
    { key: "endpoint", label: "Endpoint", render: (l) => <span className="mono small">{l.endpoint}</span> },
    { key: "status", label: "Status", render: (l) => <Pill label={String(l.httpStatus)} tone={statusTone(l.httpStatus)} /> },
    { key: "latency", label: "Latency", align: "right", render: (l) => `${l.latencyMs} ms` },
    { key: "created", label: "Called at", render: (l) => formatDateTime(l.createdAt) },
  ];

  if (!isSuperAdmin) {
    return (
      <div>
        <PageHeader title="API Logs" description="Every outbound call Gateway Quest makes — Channex, BQ, AQ, pricing-service" />
        <div className="card">
          <p className="muted">This page requires the Super_Admin role — your account doesn't have it.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="API Logs" description="Every outbound call Gateway Quest makes — Channex, BQ, AQ, pricing-service" />
      {error && (
        <div className="card" style={{ marginBottom: 20 }}>
          <p className="form-error" role="alert">{error}</p>
        </div>
      )}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="segmented" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={"segmented__btn" + (serviceFilter === "all" ? " segmented__btn--active" : "")}
            onClick={() => setServiceFilter("all")}
          >
            All services ({rows.length})
          </button>
          {services.map((service) => (
            <button
              key={service}
              type="button"
              className={"segmented__btn" + (serviceFilter === service ? " segmented__btn--active" : "")}
              onClick={() => setServiceFilter(service)}
            >
              {serviceLabel(service)} ({serviceCounts[service]})
            </button>
          ))}
        </div>
        <div className="segmented">
          <button
            type="button"
            className={"segmented__btn" + (severityFilter === "all" ? " segmented__btn--active" : "")}
            onClick={() => setSeverityFilter("all")}
          >
            All ({rows.length})
          </button>
          <button
            type="button"
            className={"segmented__btn" + (severityFilter === "warning" ? " segmented__btn--active" : "")}
            onClick={() => setSeverityFilter("warning")}
          >
            Warnings ({counts.warning})
          </button>
          <button
            type="button"
            className={"segmented__btn" + (severityFilter === "error" ? " segmented__btn--active" : "")}
            onClick={() => setSeverityFilter("error")}
          >
            Errors ({counts.error})
          </button>
          <button
            type="button"
            className={"segmented__btn" + (severityFilter === "success" ? " segmented__btn--active" : "")}
            onClick={() => setSeverityFilter("success")}
          >
            Success ({counts.success})
          </button>
        </div>
      </div>
      <div className="card">
        <DataTable
          columns={columns}
          rows={visibleRows}
          getRowKey={(l) => l.id}
          emptyMessage={
            loading
              ? "Loading…"
              : rows.length === 0
                ? "No API calls recorded yet."
                : "Nothing in this category."
          }
        />
      </div>
    </div>
  );
}
