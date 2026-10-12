import { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { logApiCall } from "../repositories/gqApiLog.repository";
import { logger } from "../services/logger";

declare module "axios" {
  export interface InternalAxiosRequestConfig {
    _gqStartedAt?: number;
  }
}

/**
 * Attaches the same request/response interceptor pair every outbound HTTP client in
 * this service used to each wire up by hand (originally built for Channex only -
 * channex.client.ts - then extended 2026-10-09 to BQ/AQ/pricing-service once the same
 * missing-keep-alive bug turned up on those too). Records one gq_api_log row per call:
 * service, method, endpoint, status, latency. No request/response bodies - removed
 * 2026-10-09 as no longer needed, this is a latency/status audit, not a payload-content
 * one.
 */
export function attachApiLogging(httpClient: AxiosInstance, service: string): void {
  httpClient.interceptors.request.use((config) => {
    config._gqStartedAt = Date.now();
    return config;
  });

  async function log(config: InternalAxiosRequestConfig, httpStatus: number): Promise<void> {
    const startedAt = config._gqStartedAt ?? Date.now();
    try {
      await logApiCall({
        service,
        method: (config.method ?? "get").toUpperCase(),
        endpoint: config.url ?? "",
        httpStatus,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      logger.error("api_log_write_failed", { service, message: err instanceof Error ? err.message : String(err) });
    }
  }

  httpClient.interceptors.response.use(
    (response) => {
      void log(response.config, response.status);
      return response;
    },
    (error: AxiosError) => {
      if (error.config) {
        void log(error.config, error.response?.status ?? 0);
      }
      return Promise.reject(error);
    }
  );
}
