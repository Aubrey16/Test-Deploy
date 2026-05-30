"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";

type ScheduleItem = {
  period_id: number;
  group_id: number;
  date: string;
  shift_config_id: number;
  id: number;
  created_at: string;
  shift_name: string;
};

type PeriodOption = {
  id: number;
  year: number;
  month: number;
  description: string;
  is_active: boolean;
  created_at: string;
};

type GroupOption = {
  id: number;
  profile_id: number;
  period_id: number;
  leader_id: number;
  desc: string;
  created_at?: string;
  updated_at?: string;  
};

export default function ScheduleReguPage() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [generatePeriodId, setGeneratePeriodId] = useState<number | "">("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateMessage, setGenerateMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");
  const token = useMemo(() => localStorage.getItem("gilar_access_token"), []);
  const currentYear = new Date().getFullYear();

  const loadSchedules = async () => {
    if (!apiBaseUrl) {
      setError("API base URL not configured");
      setLoading(false);
      return;
    }

    if (!token) {
      setError("Not authenticated. Please login first.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/schedules`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        setError(`Failed to fetch schedules: ${response.status}`);
        return;
      }

      const data = (await response.json()) as ScheduleItem[];
      setSchedules(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const loadReferences = async () => {
    if (!apiBaseUrl) {
      setReferenceError("API base URL not configured");
      setReferenceLoading(false);
      return;
    }

    if (!token) {
      setReferenceError("Not authenticated. Please login first.");
      setReferenceLoading(false);
      return;
    }

    try {
      setReferenceLoading(true);
      setReferenceError(null);

      const [periodResponse, groupResponse] = await Promise.all([
        fetch(`${apiBaseUrl}/periods`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${apiBaseUrl}/groups`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (periodResponse.ok) {
        const periodResult = (await periodResponse.json()) as PeriodOption[];
        const normalizedPeriods = Array.isArray(periodResult) ? periodResult : [];
        setPeriods(normalizedPeriods);

        const yearPeriods = normalizedPeriods.filter((period) => period.year === currentYear);
        const defaultPeriod = yearPeriods.find((period) => period.is_active) ?? yearPeriods[0] ?? null;
        setGeneratePeriodId(defaultPeriod?.id ?? "");
      } else {
        setReferenceError("Gagal mengambil data periode.");
      }

      if (groupResponse.ok) {
        const groupResult = (await groupResponse.json()) as GroupOption[];
        setGroups(Array.isArray(groupResult) ? groupResult : []);
      } else {
        setReferenceError((current) => current ?? "Gagal mengambil data regu.");
      }
    } catch (err) {
      setReferenceError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setReferenceLoading(false);
    }
  };

  useEffect(() => {
    loadSchedules();
    loadReferences();
  }, [apiBaseUrl]);

  const groupedSchedules = useMemo(() => {
    const grouped = new Map<string, { item: ScheduleItem; count: number }>();

    schedules.forEach((item) => {
      const key = `${item.period_id}-${item.group_id}-${item.date}-${item.shift_config_id}`;
      if (grouped.has(key)) {
        const existing = grouped.get(key)!;
        existing.count += 1;
      } else {
        grouped.set(key, { item, count: 1 });
      }
    });

    return Array.from(grouped.values()).map((entry) => ({ ...entry.item, schedule_count: entry.count }));
  }, [schedules]);

  const formatPeriodLabel = (periodId: number) => {
    const period = periods.find((item) => item.id === periodId);
    if (!period) {
      return `Periode ${periodId}`;
    }

    return `${period.year}-${String(period.month).padStart(2, "0")} ${period.description}`;
  };

  const formatGroupLabel = (groupId: number) => {
    const group = groups.find((item) => item.id === groupId);
    if (!group) {
      return `Regu ${groupId}`;
    }

    return group.desc?.trim() || `Regu ${group.id}`;
  };

  const getShiftConfigLabel = (shiftConfigId: number) => {
    if (shiftConfigId === 1) return "S";
    if (shiftConfigId === 2) return "M";
    if (shiftConfigId === 3) return "LD";
    return `Config ${shiftConfigId}`;
  };

  const getShiftDisplayName = (item: ScheduleItem) => {
    return item.shift_name || `Shift ${item.shift_config_id}`;
  };

  const handleGenerateSchedules = async () => {
    setGenerateMessage(null);

    if (!apiBaseUrl || !token) {
      setGenerateMessage({ type: "error", text: "Not configured or authenticated" });
      return;
    }

    if (!generatePeriodId) {
      setGenerateMessage({ type: "error", text: "Periode wajib dipilih." });
      return;
    }

    try {
      setIsGenerating(true);

      const response = await fetch(`${apiBaseUrl}/schedules/generate`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ period_id: Number(generatePeriodId) }),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const message = errorBody?.detail ?? errorBody?.message ?? `Gagal generate schedule (${response.status})`;
        setGenerateMessage({ type: "error", text: Array.isArray(message) ? message[0]?.msg ?? String(message) : String(message) });
        return;
      }

      const result = await response.json().catch(() => null);
      const message = result?.message ?? result?.detail ?? "Schedule berhasil digenerate.";
      setGenerateMessage({ type: "success", text: String(message) });
      await loadSchedules();
    } catch (err) {
      setGenerateMessage({ type: "error", text: err instanceof Error ? err.message : "Unknown error" });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/schedule" className="inline-flex items-center gap-2 text-sm text-gray-600 transition hover:text-gray-900">
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Link>
        </div>

        <div className="flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Schedule Regu</h1>
            <p className="mt-2 text-sm text-gray-600">Daftar schedule regu generate otomatis per periode.</p>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <label className="block min-w-60">
              <span className="mb-2 block text-sm font-medium text-gray-700">Periode untuk generate</span>
              <select
                value={generatePeriodId}
                onChange={(event) => setGeneratePeriodId(event.target.value ? Number(event.target.value) : "")}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
              >
                <option value="">Pilih periode</option>
                {periods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.year}-{String(period.month).padStart(2, "0")} {period.description}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleGenerateSchedules}
              disabled={isGenerating}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#a21928] px-6 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <RefreshCw className={`h-4 w-4 ${isGenerating ? "animate-spin" : ""}`} />
              {isGenerating ? "Generating..." : "Generate Otomatis"}
            </button>
          </div>
        </div>

        {generateMessage && (
          <div
            className={`rounded-2xl border p-4 text-sm ${
              generateMessage.type === "success"
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {generateMessage.text}
          </div>
        )}

        {referenceError && !referenceLoading && (
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
            {referenceError}
          </div>
        )}

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          {loading && <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700">Memuat data schedule...</div>}

          {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Error: {error}</div>}

          {!loading && !error && groupedSchedules.length === 0 && (
            <div className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">Tidak ada data schedule ditemukan.</div>
          )}

          {!loading && !error && groupedSchedules.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Tanggal</th>
                    <th className="px-4 py-2 text-left font-semibold">Regu</th>
                    <th className="px-4 py-2 text-left font-semibold">Shift</th>
                    <th className="px-4 py-2 text-left font-semibold">Periode</th>
                    <th className="px-4 py-2 text-left font-semibold">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedSchedules.map((item, idx) => {
                    return (
                      <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{item.date}</td>
                        <td className="border-t border-gray-200 px-4 py-2 font-medium text-gray-900">
                          {formatGroupLabel(item.group_id)}
                        </td>
                        <td className="border-t border-gray-200 px-4 py-2">
                          <div className="flex flex-col gap-1">
                            <span className="inline-flex w-fit items-center rounded-full bg-[#a21928]/10 px-3 py-1 text-xs font-semibold text-[#a21928]">
                              {getShiftDisplayName(item)}
                            </span>
                            <span className="text-xs text-gray-500">{getShiftConfigLabel(item.shift_config_id)}</span>
                          </div>
                        </td>
                        <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{formatPeriodLabel(item.period_id)}</td>
                        <td className="border-t border-gray-200 px-4 py-2">
                          <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                            {item.schedule_count} schedule
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="bg-gray-50 px-4 py-2 text-sm text-gray-600">Total: {groupedSchedules.length} schedule</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
