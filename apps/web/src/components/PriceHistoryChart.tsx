import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import { portalBase } from "@/types";

interface HistoryPoint {
  date: string;
  price: number;
  simulated: boolean;
}

interface HistoryResponse {
  commodity: string;
  unit: string | null;
  currency: string | null;
  history: HistoryPoint[];
}

export function PriceHistoryChart({ dealId }: { dealId: number }) {
  const { user } = useAuth();
  const base = user ? portalBase(user.role) : "/prudent";
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<HistoryResponse>(`${base}/transactions/${dealId}/price-history`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [base, dealId]);

  const points = (data?.history ?? []).map((p) => ({
    date: new Date(p.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
    price: p.price,
  }));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Price history (30 days)</h2>
        {data?.currency && <span className="text-xs text-slate-400">{data.currency} · {data.unit}</span>}
      </div>

      {loading ? (
        <p className="mt-3 text-sm text-slate-400">Loading…</p>
      ) : points.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">No price history available.</p>
      ) : (
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748b" }} interval="preserveStartEnd" minTickGap={24} />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                width={64}
                domain={["auto", "auto"]}
                tickFormatter={(v) => Number(v).toLocaleString()}
              />
              <Tooltip
                formatter={(v) => [`${data?.currency ?? ""} ${Number(v).toLocaleString()}`, "Price"]}
                contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
              />
              <Line type="monotone" dataKey="price" stroke="#0f172a" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
