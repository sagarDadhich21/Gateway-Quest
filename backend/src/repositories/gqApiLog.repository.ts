import { gq_api_log } from "@prisma/client";
import { prisma } from "./prismaClient";

export interface LogApiCallInput {
  /** "channex" | "bq" | "aq" | "pricing_service" - see clients/apiLogging.ts. */
  service: string;
  method: string;
  endpoint: string;
  httpStatus: number;
  latencyMs: number;
}

/**
 * Records one outbound call GQ made to an upstream (Channex, BQ, AQ, pricing-service -
 * see clients/apiLogging.ts), matching gq_api_log's actual purpose (per-call audit, not
 * a general-purpose event log). Method/endpoint/status/latency only - request/response
 * bodies were dropped 2026-10-09 as no longer needed. `service` added the same day,
 * when this log was extended from Channex-only to every outbound client.
 */
export async function logApiCall(input: LogApiCallInput): Promise<void> {
  await prisma.gq_api_log.create({
    data: {
      service: input.service,
      method: input.method,
      endpoint: input.endpoint,
      http_status: input.httpStatus,
      latency_ms: input.latencyMs,
    },
  });
}

export async function listApiLogs(limit: number): Promise<gq_api_log[]> {
  return prisma.gq_api_log.findMany({ orderBy: { created_at: "desc" }, take: limit });
}
