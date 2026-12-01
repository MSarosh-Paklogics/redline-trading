import { apiClient } from "@/services/http/apiClient";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});

/** Engine 3 level reaction (GET /api/v1/es-reaction-score). Context only; creates no permission. */
export async function getEngine3(tf = "10m"): Promise<Obj> {
  const { data } = await apiClient.get("/api/v1/es-reaction-score", { params: { symbol: "ES", tf }, timeout: 20_000 });
  return obj(data);
}

/** Engine 4 volume behaviour (GET /api/v1/es-volume-behavior). Evidence only; creates no permission. */
export async function getEngine4(tf = "10m"): Promise<Obj> {
  const { data } = await apiClient.get("/api/v1/es-volume-behavior", { params: { symbol: "ES", tf }, timeout: 20_000 });
  return obj(obj(data).engine4EsVolume);
}
