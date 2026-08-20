/** Tiny API client that talks to the FastAPI backend. */
const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

async function req<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
    ...opts,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(txt || `Request failed: ${res.status}`);
  }
  return (await res.json()) as T;
}

export type ApiScannedItem = {
  id: string;
  name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
};

export type ApiScanResponse = {
  items: ApiScannedItem[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  currency: string;
  merchant: string | null;
};

export type ApiReceipt = {
  id: string;
  title?: string | null;
  merchant?: string | null;
  currency: string;
  items: any[];
  diners: any[];
  groups: any[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  created_at: string;
};

export const api = {
  scanReceipt: (image_base64: string) =>
    req<ApiScanResponse>("/scan", { method: "POST", body: JSON.stringify({ image_base64 }) }),
  createReceipt: (body: Omit<ApiReceipt, "id" | "created_at">) =>
    req<ApiReceipt>("/receipts", { method: "POST", body: JSON.stringify(body) }),
  listReceipts: () => req<ApiReceipt[]>("/receipts"),
  getReceipt: (id: string) => req<ApiReceipt>(`/receipts/${id}`),
  updateReceipt: (id: string, body: Omit<ApiReceipt, "id" | "created_at">) =>
    req<ApiReceipt>(`/receipts/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteReceipt: (id: string) => req<{ ok: boolean }>(`/receipts/${id}`, { method: "DELETE" }),
};
