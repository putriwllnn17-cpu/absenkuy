"use client";

export async function apiFetch(url, options = {}) {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("pln_absen_token")
      : null;

  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`/api${url}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && typeof window !== "undefined") {
    localStorage.removeItem("pln_absen_token");
    localStorage.removeItem("pln_absen_user");
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(data.detail || "Terjadi kesalahan.");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  if (!res.ok) {
    throw new Error("Gagal memproses permintaan.");
  }
  return res;
}
