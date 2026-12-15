/**
 * Public (browser-visible) frontend configuration.
 *
 * Only `NEXT_PUBLIC_*` variables reach the browser, and Next.js inlines them
 * at build time. Never put secrets here: anything in this file is shipped to
 * every visitor. AI provider keys live only in the backend.
 */

export type ApiConfig =
  | { ok: true; baseUrl: string }
  | { ok: false; error: string };

function resolveApiBaseUrl(raw: string | undefined): ApiConfig {
  if (!raw || raw.trim() === "") {
    return { ok: false, error: "NEXT_PUBLIC_API_BASE_URL is not set." };
  }

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, error: `NEXT_PUBLIC_API_BASE_URL is not a valid URL: "${raw}".` };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "NEXT_PUBLIC_API_BASE_URL must use http or https." };
  }

  // Normalise so callers can safely append paths that start with "/".
  return { ok: true, baseUrl: url.toString().replace(/\/+$/, "") };
}

// Must be referenced literally (not via a variable) so Next.js can inline it.
export const apiConfig: ApiConfig = resolveApiBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL);
