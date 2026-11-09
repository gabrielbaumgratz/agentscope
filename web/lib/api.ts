import { translate } from "./i18n";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "agentscope.token";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const tokenStore = {
  get(): string | null {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set(t: string) {
    try { localStorage.setItem(TOKEN_KEY, t); } catch { /* private mode */ }
  },
  clear() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
  },
};

type Opts = { method?: string; body?: unknown; params?: Record<string, string | number | boolean | undefined | null> };

export async function api<T>(path: string, opts: Opts = {}): Promise<T> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(opts.params ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? "GET",
      headers: {
        ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, translate("error.network"));
  }
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/v1/auth")) {
    tokenStore.clear();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- outside React: full reload also drops in-memory state
    window.location.assign("/login");
    throw new ApiError(401, translate("error.session"));
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = typeof j.detail === "string" ? j.detail : Array.isArray(j.detail) ? j.detail.map((d: { msg: string }) => d.msg).join("; ") : msg;
    } catch { /* non-JSON */ }
    throw new ApiError(res.status, friendly(res.status, path, msg));
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

/** Known failures get a message in the UI language; validation details (400/422) keep the server text. */
function friendly(status: number, path: string, detail: string): string {
  if (status === 401 && path === "/v1/auth/login") return translate("error.badLogin");
  if (status === 409 && path === "/v1/auth/register") return translate("error.emailTaken");
  if (status === 429) return translate("error.tooMany");
  if (status === 403) return translate("error.forbidden");
  if (status === 404) return translate("error.notFound");
  if (status >= 500) return translate("error.server");
  return detail;
}

export const API_BASE = BASE;
