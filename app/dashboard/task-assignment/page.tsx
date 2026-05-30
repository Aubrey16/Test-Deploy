"use client";
"use client";

import { useCallback, useEffect, useState, useMemo } from "react";

type TaskAssignmentItem = {
  id: number;
  task_id?: number;
  group_id?: number;
  ploug_id?: number;
  period_id?: number;
  shift_timeslot_id?: number;
  assigned_date?: string;
  shift_timeslot?: {
    start_time?: string | null;
    end_time?: string | null;
  } | null;
  start_time?: string | null;
  end_time?: string | null;
};

type AutoAssignResponse = {
  success: boolean;
  message: string;
  assigned: number;
  skipped_already_assigned: number;
  skipped_no_schedule: number;
  errors: string[];
};

type PeriodOption = {
  id: number;
  year: number;
  month: number;
  description?: string | null;
  is_active?: boolean | null;
};

type PeriodDetail = PeriodOption & {
  created_at?: string;
  updated_at?: string | null;
};

type GroupOption = {
  id: number;
  desc?: string | null;
};

type PlougOption = {
  id: number;
  desc?: string | null;
  group_id?: number;
  ploug_number?: number;
};

export default function TaskAssignmentPage() {
  const [items, setItems] = useState<TaskAssignmentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAutoAssigning, setIsAutoAssigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoAssignResult, setAutoAssignResult] = useState<AutoAssignResponse | null>(null);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [selectedPeriodDetail, setSelectedPeriodDetail] = useState<PeriodDetail | null>(null);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [plougs, setPlougs] = useState<PlougOption[]>([]);
  const [tasksById, setTasksById] = useState<Record<number, { task_date?: string }>>({});
  const [selectedPeriodId, setSelectedPeriodId] = useState<number | "">("");

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");

  const loadAssignments = useCallback(async () => {
    if (!apiBaseUrl) {
      setError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
      setIsLoading(false);
      return;
    }

    const token = localStorage.getItem("gilar_access_token");
    if (!token) {
      setError("Token login tidak ditemukan. Silakan login ulang.");
      setIsLoading(false);
      return;
    }

    if (!selectedPeriodId) {
      setError("Pilih periode terlebih dahulu.");
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const params = new URLSearchParams({
        period_id: String(selectedPeriodId),
      });

      const response = await fetch(`${apiBaseUrl}/task-assignments?${params.toString()}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 400) {
          setItems([]);
          setError("data kosong");
          return;
        }
        if (response.status === 401 || response.status === 403) {
          setError("Sesi login tidak valid. Silakan login ulang.");
        } else {
          setError(`Gagal mengambil data task assignment (${response.status}).`);
        }
        return;
      }

      const data = (await response.json()) as TaskAssignmentItem[];
      const normalized = Array.isArray(data) ? data : [];
      setItems(normalized);
      // kick off loading related tasks if any task_id present
      const ids = Array.from(new Set(normalized.map((r) => r.task_id).filter(Boolean) as number[]));
      if (ids.length > 0) {
        // fire-and-forget; loadTasksForIds will update state
        loadTasksForIds(ids).catch(() => {});
      }
      if (normalized.length === 0) {
        setError("data kosong");
      }
    } catch {
      setError("Tidak bisa terhubung ke server backend untuk task assignment.");
    } finally {
      setIsLoading(false);
    }
  }, [
    apiBaseUrl,
    selectedPeriodId,
  ]);

  const loadTasksForIds = useCallback(async (ids: number[]) => {
    if (!apiBaseUrl) return;
    const token = localStorage.getItem("gilar_access_token");
    if (!token) return;

    const newMap: Record<number, { task_date?: string }> = {};
    await Promise.all(ids.map(async (taskId) => {
      try {
        const response = await fetch(`${apiBaseUrl}/tasks/${taskId}`, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) return;
        const data = await response.json();
        // some endpoints wrap in { data: [...] } for list; single GET likely returns object
        const task = data?.data ? data.data : data;
        if (task && typeof task === "object") {
          newMap[taskId] = { task_date: task.task_date };
        }
      } catch {
        // ignore individual failures
      }
    }));

    // merge with existing
    setTasksById((cur) => ({ ...cur, ...newMap }));
  }, [apiBaseUrl]);

  const loadPeriodDetail = useCallback(async (periodId: number) => {
    if (!apiBaseUrl) return;

    const token = localStorage.getItem("gilar_access_token");
    if (!token) return;

    try {
      const response = await fetch(`${apiBaseUrl}/periods/${periodId}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        setSelectedPeriodDetail(null);
        return;
      }

      const data = (await response.json()) as PeriodDetail;
      setSelectedPeriodDetail(data ?? null);
    } catch {
      setSelectedPeriodDetail(null);
    }
  }, [apiBaseUrl]);

  const loadPeriodScopedReferences = useCallback(async (periodId: number) => {
    if (!apiBaseUrl) return;

    const token = localStorage.getItem("gilar_access_token");
    if (!token) return;

    try {
      const [groupsResponse, plougsResponse] = await Promise.all([
        fetch(`${apiBaseUrl}/groups?period_id=${periodId}`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
        fetch(`${apiBaseUrl}/plougs?period_id=${periodId}`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      ]);

      if (groupsResponse.ok) {
        const data = (await groupsResponse.json()) as GroupOption[];
        setGroups(Array.isArray(data) ? data : []);
      } else {
        setGroups([]);
      }

      if (plougsResponse.ok) {
        const data = (await plougsResponse.json()) as PlougOption[];
        setPlougs(Array.isArray(data) ? data : []);
      } else {
        setPlougs([]);
      }
    } catch {
      setGroups([]);
      setPlougs([]);
    }
  }, [apiBaseUrl]);

  const loadPeriods = useCallback(async () => {
    if (!apiBaseUrl) return;
    const token = localStorage.getItem("gilar_access_token");
    if (!token) return;

    try {
      const response = await fetch(`${apiBaseUrl}/periods`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as PeriodOption[];
      const normalized = Array.isArray(data) ? data : [];
      setPeriods(normalized);
      const currentYear = new Date().getFullYear();
      const yearPeriods = normalized.filter((period) => period.year === currentYear);
      const defaultPeriod = yearPeriods.find((period) => period.is_active) ?? yearPeriods[0] ?? null;
      setSelectedPeriodId(defaultPeriod?.id ?? "");
    } catch {
      setPeriods([]);
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    loadPeriods();
  }, [loadPeriods]);

  useEffect(() => {
    if (selectedPeriodId) {
      loadPeriodDetail(Number(selectedPeriodId));
      loadPeriodScopedReferences(Number(selectedPeriodId));
      loadAssignments();
    } else {
      setSelectedPeriodDetail(null);
      setGroups([]);
      setPlougs([]);
    }
  }, [loadAssignments, loadPeriodDetail, loadPeriodScopedReferences, selectedPeriodId]);

  const handleAutoAssign = async () => {
    if (!apiBaseUrl) {
      setError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
      return;
    }

    const token = localStorage.getItem("gilar_access_token");
    if (!token) {
      setError("Token login tidak ditemukan. Silakan login ulang.");
      return;
    }

    if (!selectedPeriodId) {
      setError("Pilih periode sebelum menjalankan auto assign.");
      return;
    }

    try {
      setIsAutoAssigning(true);
      setError(null);
      setAutoAssignResult(null);

      const response = await fetch(
        `${apiBaseUrl}/task-assignments/auto-assign?period_id=${Number(selectedPeriodId)}`,
        {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ period_id: Number(selectedPeriodId) }),
        }
      );

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        const detail = typeof errorBody?.detail === "string" ? errorBody.detail : null;
        setError(detail ?? `Auto assign gagal (${response.status}).`);
        return;
      }

      const result = (await response.json()) as AutoAssignResponse;
      setAutoAssignResult(result);
      await loadAssignments();
    } catch {
      setError("Tidak bisa terhubung ke server backend saat auto assign.");
    } finally {
      setIsAutoAssigning(false);
    }
  };

  const formatPeriodLabel = () => {
    if (selectedPeriodDetail) {
      return `${selectedPeriodDetail.year}-${String(selectedPeriodDetail.month).padStart(2, "0")} ${selectedPeriodDetail.description ?? ""}`.trim();
    }

    const period = periods.find((item) => item.id === selectedPeriodId);
    if (!period) return "-";

    return `${period.year}-${String(period.month).padStart(2, "0")} ${period.description ?? ""}`.trim();
  };

  const formatGroupLabel = (groupId?: number) => {
    if (!groupId) return "-";
    const group = groups.find((item) => item.id === groupId);
    return group?.desc?.trim() || `Regu ${groupId}`;
  };

  const formatPlougLabel = (plougId?: number) => {
    if (!plougId) return "-";
    const ploug = plougs.find((item) => item.id === plougId);
    return ploug?.desc?.trim() || `Ploug ${plougId}`;
  };

  const formatShiftTime = (value?: string | null) => {
    if (!value) return "-";
    if (/^\d{2}:\d{2}(:\d{2})?(\.\d{1,6}Z)?$/.test(value)) {
      const parts = value.split(":");
      return `${parts[0]}:${parts[1]}`;
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  };

  const getShiftLabel = (row: TaskAssignmentItem) => {
    const startTime = row.shift_timeslot?.start_time ?? row.start_time;
    const endTime = row.shift_timeslot?.end_time ?? row.end_time;

    if (!startTime && !endTime) return "-";
    return `${formatShiftTime(startTime)} - ${formatShiftTime(endTime)}`;
  };

  const parseTimeToSeconds = (value?: string | null) => {
    if (!value) return 0;
    const m = value.match(/^([0-9]{2}):([0-9]{2})(?::([0-9]{2}))?/);
    if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0);
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return 0;
    return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
  };

  const collator = useMemo(() => new Intl.Collator("id", { numeric: true, sensitivity: "base" }), []);

  const sortedItems = useMemo(() => {
    const copy = [...items];
    copy.sort((a, b) => {
      const parseDateMs = (v?: string | undefined) => {
        if (!v) return Number.POSITIVE_INFINITY;
        const t = Date.parse(v);
        return Number.isNaN(t) ? Number.POSITIVE_INFINITY : t;
      };

      const ad = parseDateMs(a.assigned_date as string | undefined);
      const bd = parseDateMs(b.assigned_date as string | undefined);
      if (ad !== bd) return ad - bd;

      const aGroupId = a.group_id ?? 0;
      const bGroupId = b.group_id ?? 0;
      if (aGroupId !== bGroupId) return aGroupId - bGroupId;
      const aGroup = formatGroupLabel(a.group_id);
      const bGroup = formatGroupLabel(b.group_id);
      const g = collator.compare(aGroup, bGroup);
      if (g !== 0) return g;

      const aPloug = plougs.find((p) => p.id === a.ploug_id);
      const bPloug = plougs.find((p) => p.id === b.ploug_id);
      const aPlougNum = aPloug?.ploug_number ?? 0;
      const bPlougNum = bPloug?.ploug_number ?? 0;
      if (aPlougNum !== bPlougNum) return aPlougNum - bPlougNum;

      const aStart = parseTimeToSeconds(a.shift_timeslot?.start_time ?? a.start_time);
      const bStart = parseTimeToSeconds(b.shift_timeslot?.start_time ?? b.start_time);
      if (aStart !== bStart) return aStart - bStart;

      const aEnd = parseTimeToSeconds(a.shift_timeslot?.end_time ?? a.end_time);
      const bEnd = parseTimeToSeconds(b.shift_timeslot?.end_time ?? b.end_time);
      return aEnd - bEnd;
    });
    return copy;
  }, [items, plougs, collator]);

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
          <h1 className="text-3xl font-bold text-gray-900">Pembagian Tugas</h1>
            <p className="mt-2 text-sm text-gray-600">Kelola assignment task dan jalankan auto assign dari satu halaman.</p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              value={selectedPeriodId}
              onChange={(event) => setSelectedPeriodId(event.target.value ? Number(event.target.value) : "")}
              className="h-11 w-full rounded-full border border-gray-200 bg-white px-4 text-sm text-gray-700 shadow-sm focus:border-[#a21928] focus:outline-none focus:ring-2 focus:ring-[#a21928]/30 sm:w-64"
            >
              <option value="">Pilih periode</option>
              {periods.map((period) => (
                <option key={period.id} value={period.id}>
                  {period.year}-{String(period.month).padStart(2, "0")} {period.description ?? ""}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleAutoAssign}
              disabled={isAutoAssigning || isLoading}
              className="h-11 rounded-full bg-[#a21928] px-6 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAutoAssigning ? "Menjalankan Auto Assign..." : "Auto Assign"}
            </button>
          </div>
        </div>

        {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        {autoAssignResult && (
          <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <p className="font-semibold">{autoAssignResult.message || "Auto assign selesai."}</p>
            <p className="mt-2">Assigned: {autoAssignResult.assigned}</p>
            <p>Skipped (already assigned): {autoAssignResult.skipped_already_assigned}</p>
            <p>Skipped (no schedule): {autoAssignResult.skipped_no_schedule}</p>
            {autoAssignResult.errors.length > 0 && (
              <div className="mt-2">
                <p className="font-semibold">Errors:</p>
                <ul className="list-disc pl-5">
                  {autoAssignResult.errors.map((item, index) => (
                    <li key={`${item}-${index}`}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {isLoading && <div className="rounded-2xl bg-white p-6 text-sm text-gray-600 shadow-sm">Memuat data task assignment...</div>}

        {!isLoading && !error && items.length === 0 && (
          <div className="rounded-2xl bg-white p-6 text-sm text-gray-600 shadow-sm">Belum ada data task assignment.</div>
        )}

        {!isLoading && !error && items.length > 0 && (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
            <table className="min-w-full text-sm text-gray-700">
              <thead className="bg-gray-100 text-xs uppercase tracking-wider text-gray-600">
                <tr>
                  <th className="px-4 py-3 text-left">Regu</th>
                  <th className="px-4 py-3 text-left">Task Date</th>
                  <th className="px-4 py-3 text-left">Ploug</th>
                  <th className="px-4 py-3 text-left">Periode</th>
                  <th className="px-4 py-3 text-left">Jam Shift</th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((row) => (
                  <tr key={row.id} className="border-t border-gray-200">
                    <td className="px-4 py-3">{formatGroupLabel(row.group_id)}</td>
                    <td className="px-4 py-3">{tasksById[row.task_id ?? -1]?.task_date ?? (row.assigned_date ?? "-")}</td>
                    <td className="px-4 py-3">{formatPlougLabel(row.ploug_id)}</td>
                    <td className="px-4 py-3">{selectedPeriodDetail ? formatPeriodLabel() : (row.period_id ? formatPeriodLabel() : "-")}</td>
                    <td className="px-4 py-3">{getShiftLabel(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}