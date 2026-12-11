const tok = {
  get: () => localStorage.getItem("a"),
  set: (a, r) => { localStorage.setItem("a", a); if (r) localStorage.setItem("r", r); },
  clear: () => { localStorage.removeItem("a"); localStorage.removeItem("r"); },
};
async function call(path, method = "GET", body, retry = true) {
  const headers = { "Content-Type": "application/json" };
  if (tok.get()) headers.Authorization = "Bearer " + tok.get();
  const res = await fetch("/api" + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401 && retry && localStorage.getItem("r")) {
    const rr = await fetch("/api/auth/refresh/", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: localStorage.getItem("r") }) });
    if (rr.ok) { tok.set((await rr.json()).access); return call(path, method, body, false); }
    tok.clear(); location.href = "/login";
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(Object.values(data).flat().join(" ") || "Request failed");
  return data;
}
export const api = {
  get: (p) => call(p), post: (p, b) => call(p, "POST", b),
  patch: (p, b) => call(p, "PATCH", b), del: (p) => call(p, "DELETE"),
};
export { tok };
