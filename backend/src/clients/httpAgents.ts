import http from "http";
import https from "https";

/**
 * Shared keep-alive agents for every outbound HTTP client in this service (BQ, AQ,
 * pricing-service, Channex). Without an explicit keep-alive agent, Node's default
 * http(s) agents open a brand new TCP connection and do a full TLS handshake on every
 * single outbound call, even two calls to the same host milliseconds apart - confirmed
 * live 2026-10-07 on the Channex client via gq_api_log (a flat ~250-500ms latency floor
 * regardless of endpoint complexity, the signature of fixed per-call connection-setup
 * overhead). Reusing the connection across calls removes that overhead; this is
 * standard practice for any client making repeated calls to the same host, not specific
 * to Channex - every one of this service's upstreams gets the same fix.
 */
export const keepAliveHttpAgent = new http.Agent({ keepAlive: true, maxSockets: 20 });
export const keepAliveHttpsAgent = new https.Agent({ keepAlive: true, maxSockets: 20 });
