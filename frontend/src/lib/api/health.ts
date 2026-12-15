import { apiConfig } from "@/lib/config";

/** Mirrors `HealthResponse` in backend/app/schemas/health.py. */
export type HealthResponse = {
  status: "ok";
  service: string;
  version: string;
  environment: "development" | "test" | "production";
  timestamp: string; // ISO 8601, UTC
};

export type HealthCheckResult =
  | { state: "online"; health: HealthResponse; latencyMs: number }
  | { state: "offline"; reason: string }
  | { state: "misconfigured"; reason: string };

const HEALTH_PATH = "/api/v1/health";
const REQUEST_TIMEOUT_MS = 5_000;
const ENVIRONMENTS = new Set(["development", "test", "production"]);

/**
 * Runtime validation of the response body. TypeScript types disappear at
 * runtime, so data crossing a network boundary must be checked before use.
 */
function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    v.status === "ok" &&
    typeof v.service === "string" &&
    typeof v.version === "string" &&
    typeof v.environment === "string" &&
    ENVIRONMENTS.has(v.environment) &&
    typeof v.timestamp === "string" &&
    !Number.isNaN(Date.parse(v.timestamp))
  );
}

/**
 * Calls the backend health endpoint. Never throws: every failure mode is
 * returned as a typed result so the UI can render it explicitly.
 */
export async function checkBackendHealth(signal?: AbortSignal): Promise<HealthCheckResult> {
  if (!apiConfig.ok) {
    return { state: "misconfigured", reason: apiConfig.error };
  }

  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const combinedSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const startedAt = performance.now();

  let response: Response;
  try {
    response = await fetch(`${apiConfig.baseUrl}${HEALTH_PATH}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: combinedSignal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return { state: "offline", reason: `No response within ${REQUEST_TIMEOUT_MS / 1000}s.` };
    }
    // Network errors and CORS rejections both surface as a TypeError, and the
    // browser deliberately hides which one it was.
    return {
      state: "offline",
      reason: "Backend unreachable (server down, wrong URL, or origin not allowed by CORS).",
    };
  }

  if (!response.ok) {
    return { state: "offline", reason: `Health check failed with HTTP ${response.status}.` };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { state: "offline", reason: "Health endpoint returned a non-JSON response." };
  }

  if (!isHealthResponse(body)) {
    return { state: "offline", reason: "Health response did not match the expected contract." };
  }

  return {
    state: "online",
    health: body,
    latencyMs: Math.round(performance.now() - startedAt),
  };
}
