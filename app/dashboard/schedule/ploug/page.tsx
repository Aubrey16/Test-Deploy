"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, Eye, FileText } from "lucide-react";
import { useRouter } from "next/navigation";

type PlougItem = {
  id: number;
  profile_id: number;
  period_id: number;
  group_id: number;
  desc: string;
  ploug_leader_id: number;
  created_at: string;
  updated_at: string;
};

type GroupedPlougItem = PlougItem & {
  petugas_count: number;
  itemIds: number[];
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
  desc: string;
};

type ProfileOption = {
  id: number;
  full_name: string;
};

type SchedulePlougItem = {
  ploug_number?: number;
  start_time?: string | null;
  end_time?: string | null;
  id: number;
  schedule_id?: number;
  ploug_id?: number;
  period_id?: number;
};

type ScheduleOption = {
  id: number;
  period_id: number;
  group_id: number;
  date: string;
  shift_name: string;
};

type ReportPlougItem = {
  ploug_id: number;
  task_assign_id: number;
  period_id: number;
  time: string;
  incident: string;
  description: string;
  actions: string;
  explanation: string;
  photo_name: string;
  id: number;
  created_at: string;
  updated_at: string;
};

type ReportListResponse = {
  data: ReportPlougItem[];
  totaldata: number;
  totalpages: number;
  page: number;
  limit: number;
};

export default function SchedulePlougPage() {
  const router = useRouter();
  const [plougs, setPlougs] = useState<PlougItem[]>([]);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [schedulePlougs, setSchedulePlougs] = useState<SchedulePlougItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodLoading, setPeriodLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [periodError, setPeriodError] = useState<string | null>(null);
  const [selectedPeriodId, setSelectedPeriodId] = useState<number | "">("");
  const [selectedScheduleId, setSelectedScheduleId] = useState<number | "">("");
  const [selectedPloug, setSelectedPloug] = useState<GroupedPlougItem | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [reportHistory, setReportHistory] = useState<ReportPlougItem[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(0);

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");
  const token = useMemo(() => localStorage.getItem("gilar_access_token"), []);

  const loadPlougs = async () => {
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

      const response = await fetch(`${apiBaseUrl}/plougs`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        setError(`Failed to fetch plougs: ${response.status}`);
        return;
      }

      const data = (await response.json()) as PlougItem[];
      setPlougs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const loadPeriods = async () => {
    if (!apiBaseUrl) {
      setPeriodError("API base URL not configured");
      setPeriodLoading(false);
      return;
    }

    if (!token) {
      setPeriodError("Not authenticated. Please login first.");
      setPeriodLoading(false);
      return;
    }

    try {
      setPeriodLoading(true);
      setPeriodError(null);

      const [periodResponse, groupResponse, profileResponse] = await Promise.all([
        fetch(`${apiBaseUrl}/periods`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${apiBaseUrl}/groups`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${apiBaseUrl}/profiles?page=1&limit=100`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (periodResponse.ok) {
        const data = (await periodResponse.json()) as PeriodOption[];
        setPeriods(Array.isArray(data) ? data : []);
      }

      if (groupResponse.ok) {
        const data = (await groupResponse.json()) as GroupOption[];
        setGroups(Array.isArray(data) ? data : []);
      }

      if (profileResponse.ok) {
        const data = (await profileResponse.json());
        setProfiles(Array.isArray(data) ? data : data?.data ?? []);
      }
    } catch (err) {
      setPeriodError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setPeriodLoading(false);
    }
  };

  const loadSchedulePlougsByScheduleId = async (scheduleId: number) => {
    if (!apiBaseUrl || !token) return;

    try {
      const response = await fetch(`${apiBaseUrl}/schedule-plougs/schedule/${scheduleId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) return;

      const data = await response.json();
      const normalized = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : data
            ? [data]
            : [];
      setSchedulePlougs(normalized as SchedulePlougItem[]);
    } catch (err) {
      console.error("Error loading schedule plougs:", err);
    }
  };

  useEffect(() => {
    loadPlougs();
    loadPeriods();
  }, [apiBaseUrl, token]);

  const groupedPlougs = useMemo(() => {
    const grouped = new Map<string, { item: PlougItem; count: number; itemIds: number[] }>();

    plougs.forEach((item) => {
      const key = `${item.group_id}-${item.ploug_leader_id}-${item.period_id}-${item.desc}`;

      if (grouped.has(key)) {
        const existing = grouped.get(key)!;
        existing.count += 1;
        if (!existing.itemIds.includes(item.id)) {
          existing.itemIds.push(item.id);
        }
      } else {
        grouped.set(key, {
          item,
          count: 1,
          itemIds: [item.id],
        });
      }
    });

    return Array.from(grouped.values()).map(
      (entry) =>
        ({
          ...entry.item,
          petugas_count: entry.count,
          itemIds: entry.itemIds,
        } as GroupedPlougItem)
    );
  }, [plougs]);

  const filteredPlougs = useMemo(() => {
    if (!selectedPeriodId) return groupedPlougs;
    return groupedPlougs.filter((p) => p.period_id === Number(selectedPeriodId));
  }, [groupedPlougs, selectedPeriodId]);

  const filteredSchedules = useMemo(() => {
    if (!selectedPeriodId) return schedules;
    return schedules.filter((s) => s.period_id === Number(selectedPeriodId));
  }, [schedules, selectedPeriodId]);

  const handleGenerateSchedulePlougs = async () => {
    setMessage(null);

    if (!apiBaseUrl || !token) {
      setMessage({ type: "error", text: "Not configured or authenticated" });
      return;
    }

    if (!selectedPeriodId) {
      setMessage({ type: "error", text: "Periode wajib dipilih." });
      return;
    }

    try {
      setIsGenerating(true);

      const response = await fetch(`${apiBaseUrl}/schedule-plougs/generate-by-period/${selectedPeriodId}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const errorMsg = errorBody?.detail ?? errorBody?.message ?? `Gagal generate schedule ploug (${response.status})`;
        setMessage({ type: "error", text: Array.isArray(errorMsg) ? errorMsg[0]?.msg ?? String(errorMsg) : String(errorMsg) });
        return;
      }

      const result = await response.json().catch(() => null);
      const successMsg = result?.message ?? result?.detail ?? "Schedule ploug berhasil digenerate.";
      setMessage({ type: "success", text: String(successMsg) });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Unknown error" });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleViewSchedule = async (ploug: GroupedPlougItem) => {
    setSelectedPloug(ploug);

    const plougId = ploug.itemIds[0];
    if (plougId) {
      try {
        const response = await fetch(`${apiBaseUrl}/schedule-plougs/ploug/${plougId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          setSchedulePlougs([]);
          return;
        }

        const data = await response.json();
        const normalized = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : data
              ? [data]
              : [];
        setSchedulePlougs(normalized as SchedulePlougItem[]);
      } catch (err) {
        console.error("Error loading schedule plougs by ploug id:", err);
        setSchedulePlougs([]);
      }
    } else {
      setSchedulePlougs([]);
    }
  };

  const loadReportHistory = async (plougId: number, page: number = 1) => {
    if (!apiBaseUrl || !token) return;

    try {
      setReportLoading(true);
      setReportError(null);

      const response = await fetch(`${apiBaseUrl}/reports/ploug/${plougId}?page=${page}&limit=10`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        setReportError(`Gagal memuat histori laporan (${response.status})`);
        return;
      }

      const result = (await response.json()) as ReportListResponse;
      setReportHistory(result.data ?? []);
      setHistoryTotalPages(result.totalpages ?? 0);
      setHistoryPage(page);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setReportLoading(false);
    }
  };

  const handleViewReportHistory = async (ploug: GroupedPlougItem) => {
    const plougId = ploug.itemIds[0];
    if (plougId) {
      setShowHistory(true);
      await loadReportHistory(plougId, 1);
    }
  };

  const handleViewReportDetail = (taskAssignId: number) => {
    router.push(`/dashboard/laporan/detail/${taskAssignId}`);
  };

  const formatPeriodLabel = (periodId: number) => {
    const period = periods.find((p) => p.id === periodId);
    if (!period) return `Periode ${periodId}`;
    return `${period.year}-${String(period.month).padStart(2, "0")} ${period.description}`;
  };

  const formatGroupLabel = (groupId: number) => {
    const group = groups.find((g) => g.id === groupId);
    return group?.desc ?? `Regu ${groupId}`;
  };

  const formatProfileLabel = (profileId: number) => {
    const profile = profiles.find((p) => p.id === profileId);
    return profile?.full_name ?? `Petugas ${profileId}`;
  };

  const formatTime = (timeStr?: string | null) => {
    if (!timeStr) return "-";

    if (/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr)) {
      const [hour, minute] = timeStr.split(":");
      return `${hour}:${minute}`;
    }

    try {
      const date = new Date(timeStr);
      if (Number.isNaN(date.getTime())) {
        return timeStr;
      }
      return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch {
      return timeStr;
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
            <h1 className="text-3xl font-bold text-gray-900">Schedule Ploug</h1>
            <p className="mt-2 text-sm text-gray-600">Generate schedule ploug otomatis berdasarkan periode.</p>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <label className="block min-w-60">
              <span className="mb-2 block text-sm font-medium text-gray-700">Filter Periode</span>
              <select
                value={selectedPeriodId}
                onChange={(event) => {
                  setSelectedPeriodId(event.target.value ? Number(event.target.value) : "");
                  setSelectedScheduleId("");
                }}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
              >
                <option value="">Semua periode</option>
                {periods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.year}-{String(period.month).padStart(2, "0")} {period.description}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-60">
              <span className="mb-2 block text-sm font-medium text-gray-700">Pilih Schedule</span>
              <select
                value={selectedScheduleId}
                onChange={(event) => setSelectedScheduleId(event.target.value ? Number(event.target.value) : "")}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
              >
                <option value="">Pilih schedule</option>
                {filteredSchedules.map((schedule) => (
                  <option key={schedule.id} value={schedule.id}>
                    {schedule.date} - {schedule.shift_name}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleGenerateSchedulePlougs}
              disabled={isGenerating || !selectedPeriodId}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#a21928] px-6 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <RefreshCw className={`h-4 w-4 ${isGenerating ? "animate-spin" : ""}`} />
              {isGenerating ? "Generating..." : "Generate Otomatis"}
            </button>
          </div>
        </div>

        {message && (
          <div
            className={`rounded-2xl border p-4 text-sm ${
              message.type === "success"
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {message.text}
          </div>
        )}

        {periodError && !periodLoading && (
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
            {periodError}
          </div>
        )}

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          {loading && <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700">Memuat data ploug...</div>}

          {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Error: {error}</div>}

          {!loading && !error && filteredPlougs.length === 0 && (
            <div className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">Tidak ada data ploug ditemukan.</div>
          )}

          {!loading && !error && filteredPlougs.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Deskripsi</th>
                    <th className="px-4 py-2 text-left font-semibold">Jumlah Petugas</th>
                    <th className="px-4 py-2 text-left font-semibold">Ketua Ploug</th>
                    <th className="px-4 py-2 text-left font-semibold">Regu</th>
                    <th className="px-4 py-2 text-left font-semibold">Periode</th>
                    <th className="px-4 py-2 text-left font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPlougs.map((item, idx) => (
                    <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{item.desc || "-"}</td>
                      <td className="border-t border-gray-200 px-4 py-2">
                        <span className="inline-flex items-center rounded-full bg-[#a21928]/10 px-3 py-1 text-xs font-semibold text-[#a21928]">
                          {item.petugas_count} petugas
                        </span>
                      </td>
                      <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{formatProfileLabel(item.ploug_leader_id)}</td>
                      <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{formatGroupLabel(item.group_id)}</td>
                      <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{formatPeriodLabel(item.period_id)}</td>
                      <td className="border-t border-gray-200 px-4 py-2">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleViewSchedule(item)}
                            className="inline-flex items-center gap-1 rounded bg-[#a21928] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#8d1421]"
                          >
                            <Eye className="h-3 w-3" />
                            Jadwal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewReportHistory(item)}
                            className="inline-flex items-center gap-1 rounded bg-gray-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-gray-700"
                          >
                            <FileText className="h-3 w-3" />
                            Histori
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="bg-gray-50 px-4 py-2 text-sm text-gray-600">Total: {filteredPlougs.length} ploug</div>
            </div>
          )}
        </div>

        {selectedPloug && (
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Schedule Ploug</h2>
                <p className="text-sm text-gray-600">
                  {selectedPloug.desc || "Ploug"} - {formatGroupLabel(selectedPloug.group_id)} - {formatPeriodLabel(selectedPloug.period_id)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPloug(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Tutup
              </button>
            </div>

            {schedulePlougs.length === 0 ? (
              <div className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">
                Belum ada schedule ploug untuk ploug ini. Silakan generate terlebih dahulu.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                        <th className="px-4 py-2 text-left font-semibold">Ploug</th>
                      <th className="px-4 py-2 text-left font-semibold">Start Time</th>
                      <th className="px-4 py-2 text-left font-semibold">End Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedulePlougs.map((item, idx) => (
                      <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                          <td className="border-t border-gray-200 px-4 py-2 text-gray-700">
                            <span className="inline-flex items-center rounded-full bg-[#a21928]/10 px-3 py-1 text-xs font-semibold text-[#a21928]">
                              Ploug {item.ploug_number ?? "-"}
                            </span>
                          </td>
                        <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{formatTime(item.start_time)}</td>
                        <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{formatTime(item.end_time)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="bg-gray-50 px-4 py-2 text-sm text-gray-600">Total: {schedulePlougs.length} schedule ploug</div>
              </div>
            )}
          </div>
        )}

        {showHistory && (
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Histori Laporan</h2>
                <p className="text-sm text-gray-600">
                  {selectedPloug?.desc || "Ploug"} - {selectedPloug ? formatGroupLabel(selectedPloug.group_id) : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Tutup
              </button>
            </div>

            {reportLoading && (
              <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700">Memuat histori laporan...</div>
            )}

            {reportError && (
              <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{reportError}</div>
            )}

            {!reportLoading && !reportError && reportHistory.length === 0 && (
              <div className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">Belum ada histori laporan untuk ploug ini.</div>
            )}

            {!reportLoading && !reportError && reportHistory.length > 0 && (
              <>
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold">Waktu</th>
                        <th className="px-4 py-2 text-left font-semibold">Insiden</th>
                        <th className="px-4 py-2 text-left font-semibold">Keterangan</th>
                        <th className="px-4 py-2 text-left font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportHistory.map((item, idx) => (
                        <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                          <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{item.time || "-"}</td>
                          <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{item.incident || "-"}</td>
                          <td className="border-t border-gray-200 px-4 py-2 text-gray-700">{item.description || "-"}</td>
                          <td className="border-t border-gray-200 px-4 py-2">
                            <button
                              type="button"
                              onClick={() => handleViewReportDetail(item.task_assign_id)}
                              className="inline-flex items-center gap-1 rounded bg-[#a21928] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#8d1421]"
                            >
                              <Eye className="h-3 w-3" />
                              Lihat Detail
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="bg-gray-50 px-4 py-2 text-sm text-gray-600">Total: {reportHistory.length} laporan</div>
                </div>

                {historyTotalPages > 1 && (
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const plougId = selectedPloug?.itemIds[0];
                        if (plougId && historyPage > 1) loadReportHistory(plougId, historyPage - 1);
                      }}
                      disabled={historyPage <= 1}
                      className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Sebelumnya
                    </button>
                    <span className="text-sm text-gray-600">
                      Halaman {historyPage} dari {historyTotalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const plougId = selectedPloug?.itemIds[0];
                        if (plougId && historyPage < historyTotalPages) loadReportHistory(plougId, historyPage + 1);
                      }}
                      disabled={historyPage >= historyTotalPages}
                      className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Selanjutnya
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}