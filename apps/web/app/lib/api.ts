export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export function getUserId(): string {
  if (typeof window === "undefined") return "server";
  const key = "hc_user_id";
  let v = localStorage.getItem(key);
  if (!v) {
    v = "anon_" + crypto.randomUUID();
    localStorage.setItem(key, v);
  }
  return v;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  // 匿名用户 id
  if (typeof window !== "undefined") {
    headers.set("X-User-Id", getUserId());
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}
