"use client";

import { useEffect, useState } from "react";

import { checkBackendHealth, type HealthCheckResult } from "@/lib/api/health";

const POLL_INTERVAL_MS = 30_000;

type Status = { state: "checking" } | (HealthCheckResult & { checkedAt: Date });

const STYLES: Record<Status["state"], { dot: string; label: string }> = {
  checking: { dot: "bg-zinc-400 animate-pulse", label: "Checking backend…" },
  online: { dot: "bg-emerald-500", label: "Backend online" },
  offline: { dot: "bg-red-500", label: "Backend unreachable" },
  misconfigured: { dot: "bg-amber-500", label: "Frontend misconfigured" },
};

/**
 * Backend connectivity indicator. Runs in the browser (client component) so
 * it exercises the real browser → API path, including CORS.
 */
export function BackendStatus() {
  const [status, setStatus] = useState<Status>({ state: "checking" });
  // Incrementing this restarts the effect, i.e. triggers an immediate re-check.
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let controller: AbortController | null = null;

    const runCheck = () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      void checkBackendHealth(current.signal).then((result) => {
        // Ignore results from checks cancelled by unmount or a newer check.
        if (!current.signal.aborted) setStatus({ ...result, checkedAt: new Date() });
      });
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      controller?.abort();
    };
  }, [refreshKey]);

  const retry = () => {
    setStatus({ state: "checking" });
    setRefreshKey((key) => key + 1);
  };

  const style = STYLES[status.state];

  return (
    <section
      aria-labelledby="backend-status-heading"
      className="w-full rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="backend-status-heading" className="text-sm font-medium text-zinc-500">
          API connectivity
        </h2>
        <button
          type="button"
          onClick={retry}
          disabled={status.state === "checking"}
          className="rounded-md border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          Re-check
        </button>
      </div>

      <div role="status" aria-live="polite" className="mt-3">
        <p className="flex items-center gap-2 font-medium">
          <span aria-hidden="true" className={`inline-block size-2.5 rounded-full ${style.dot}`} />
          {style.label}
        </p>

        {status.state === "online" && (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
            <dt>Service</dt>
            <dd>{status.health.service}</dd>
            <dt>Version</dt>
            <dd>{status.health.version}</dd>
            <dt>Environment</dt>
            <dd>{status.health.environment}</dd>
            <dt>Latency</dt>
            <dd>{status.latencyMs} ms</dd>
          </dl>
        )}

        {(status.state === "offline" || status.state === "misconfigured") && (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{status.reason}</p>
        )}

        {status.state !== "checking" && (
          <p className="mt-2 text-xs text-zinc-500">
            Last checked {status.checkedAt.toLocaleTimeString()}
          </p>
        )}
      </div>
    </section>
  );
}
