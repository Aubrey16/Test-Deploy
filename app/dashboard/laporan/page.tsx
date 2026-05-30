"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type TaskItem = {
  id: number;
  period_id: number;
  task_date: string;
  shift_timeslot_id: number;
  vehicle_id: number;
  route: string;
  description: string;
  staff_id: number;
  year: number;
  month: number;
  staff_name: string;
  vehicle_name: string;
  created_at: string;
  updated_at: string;
};

type ShiftTimeslot = {
  id: number;
  shift_config_id: number;
  ploug_number: number;
  start_time: string;
  end_time: string;
  created_at: string;
};

type PeriodOption = {
  id: number;
  year: number;
  month: number;
  description: string;
  is_active: boolean;
  created_at: string;
};

type VehicleItem = {
  id: number;
  no_police: string;
  type: string;
  description: string;
  created_at: string;
  updated_at: string;
};

type TaskListResponse = {
  data: TaskItem[];
  totaldata: number;
  totalpages: number;
  page: number;
  limit: number;
};

export default function LaporanPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [vehicles, setVehicles] = useState<VehicleItem[]>([]);
  const [shiftTimeslots, setShiftTimeslots] = useState<ShiftTimeslot[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isReferenceLoading, setIsReferenceLoading] = useState(true);
  const [isShiftTimeslotsLoading, setIsShiftTimeslotsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [shiftTimeslotError, setShiftTimeslotError] = useState<string | null>(null);
  const [editTask, setEditTask] = useState<TaskItem | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [editFormData, setEditFormData] = useState({
    period_id: 0,
    task_date: "",
    shift_timeslot_id: 0,
    vehicle_id: 0,
    route: "",
    description: "",
  });

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");

  useEffect(() => {
    const loadTasks = async () => {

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

      try {
        setIsLoading(true);
        setError(null);

        const response = await fetch(`${apiBaseUrl}/tasks?page=1&limit=50`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            setError("Sesi login tidak valid. Silakan login ulang.");
          } else {
            setError("Gagal mengambil data laporan dari endpoint /tasks.");
          }
          return;
        }

        const result = (await response.json()) as TaskListResponse;
        setTasks(result.data ?? []);
      } catch {
        setError("Tidak bisa terhubung ke server backend.");
      } finally {
        setIsLoading(false);
      }
    };

    loadTasks();
  }, [apiBaseUrl]);

  useEffect(() => {
    const loadReferences = async () => {
      if (!apiBaseUrl) {
        setReferenceError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
        setIsReferenceLoading(false);
        return;
      }

      const token = localStorage.getItem("gilar_access_token");
      if (!token) {
        setReferenceError("Token login tidak ditemukan. Silakan login ulang.");
        setIsReferenceLoading(false);
        return;
      }

      try {
        setIsReferenceLoading(true);
        setReferenceError(null);

        const [periodResponse, vehicleResponse] = await Promise.all([
          fetch(`${apiBaseUrl}/periods`, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${apiBaseUrl}/vehicles`, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (periodResponse.ok) {
          const periodResult = (await periodResponse.json()) as PeriodOption[];
          setPeriods(Array.isArray(periodResult) ? periodResult : []);
        } else {
          setReferenceError("Gagal mengambil data periode.");
        }

        if (vehicleResponse.ok) {
          const vehicleResult = (await vehicleResponse.json()) as { data: VehicleItem[] };
          setVehicles(Array.isArray(vehicleResult.data) ? vehicleResult.data : []);
        } else {
          setReferenceError((current) => current ?? "Gagal mengambil data kendaraan.");
        }
      } catch {
        setReferenceError("Tidak bisa terhubung ke server backend untuk referensi edit task.");
      } finally {
        setIsReferenceLoading(false);
      }
    };

    loadReferences();
  }, [apiBaseUrl]);

  useEffect(() => {
    const loadShiftTimeslots = async () => {
      if (!apiBaseUrl) {
        setShiftTimeslotError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
        setIsShiftTimeslotsLoading(false);
        return;
      }

      const token = localStorage.getItem("gilar_access_token");
      if (!token) {
        setShiftTimeslotError("Token login tidak ditemukan. Silakan login ulang.");
        setIsShiftTimeslotsLoading(false);
        return;
      }

      try {
        setIsShiftTimeslotsLoading(true);
        setShiftTimeslotError(null);

        const response = await fetch(`${apiBaseUrl}/shift-timeslots`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          setShiftTimeslotError("Gagal mengambil data shift timeslot.");
          return;
        }

        const result = (await response.json()) as ShiftTimeslot[];
        setShiftTimeslots(Array.isArray(result) ? result : []);
      } catch {
        setShiftTimeslotError("Tidak bisa terhubung ke server backend untuk shift timeslot.");
      } finally {
        setIsShiftTimeslotsLoading(false);
      }
    };

    loadShiftTimeslots();
  }, [apiBaseUrl]);

  const filteredTasks = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return tasks;

    return tasks.filter((task) => {
      const route = task.route.toLowerCase();
      const description = task.description.toLowerCase();
      const date = task.task_date.toLowerCase();
      return route.includes(search) || description.includes(search) || date.includes(search);
    });
  }, [query, tasks]);

  const getShiftLabel = (shiftTimeslotId: number) => {
    const shiftTimeslot = shiftTimeslots.find((item) => item.id === shiftTimeslotId);
    if (!shiftTimeslot) {
      return `Shift ${shiftTimeslotId}`;
    }

    const shiftType =
      shiftTimeslot.shift_config_id === 1 ? "S" : shiftTimeslot.shift_config_id === 2 ? "M" : `Config ${shiftTimeslot.shift_config_id}`;

    return `Shift ${shiftTimeslot.id} (${shiftType})`;
  };

  const getPeriodLabel = (periodId: number) => {
    const period = periods.find((item) => item.id === periodId);
    if (!period) {
      return String(periodId);
    }

    return `${period.year}-${String(period.month).padStart(2, "0")} ${period.description}`;
  };

  const getVehicleLabel = (vehicleId: number) => {
    const vehicle = vehicles.find((item) => item.id === vehicleId);
    if (!vehicle) {
      return String(vehicleId);
    }

    return vehicle.description || vehicle.no_police || `Vehicle ${vehicle.id}`;
  };

  const openEditModal = (task: TaskItem) => {
    setEditTask(task);
    setEditFormData({
      period_id: task.period_id,
      task_date: task.task_date,
      shift_timeslot_id: task.shift_timeslot_id,
      vehicle_id: task.vehicle_id,
      route: task.route,
      description: task.description,
    });
    setSubmitMessage(null);
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditTask(null);
    setSubmitMessage(null);
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus task ini?")) {
      return;
    }

    const token = localStorage.getItem("gilar_access_token");
    if (!apiBaseUrl || !token) {
      setSubmitMessage({ type: "error", text: "Konfigurasi API atau token login tidak tersedia." });
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitMessage(null);

      const response = await fetch(`${apiBaseUrl}/tasks/${taskId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        setSubmitMessage({ type: "error", text: `Gagal menghapus task (${response.status})` });
        return;
      }

      setSubmitMessage({ type: "success", text: "Task berhasil dihapus." });
      setTasks((current) => current.filter((task) => task.id !== taskId));
    } catch {
      setSubmitMessage({ type: "error", text: "Tidak bisa terhubung ke server backend." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateTask = async () => {
    const token = localStorage.getItem("gilar_access_token");
    if (!apiBaseUrl || !token || !editTask) {
      setSubmitMessage({ type: "error", text: "Konfigurasi API atau data edit belum tersedia." });
      return;
    }

    if (!editFormData.task_date || !editFormData.route.trim() || !editFormData.description.trim()) {
      setSubmitMessage({ type: "error", text: "Tanggal, rute, dan sasaran wajib diisi." });
      return;
    }

    if (!editFormData.period_id || !editFormData.shift_timeslot_id || !editFormData.vehicle_id) {
      setSubmitMessage({ type: "error", text: "Periode, shift timeslot, dan kendaraan wajib dipilih." });
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitMessage(null);

      const response = await fetch(`${apiBaseUrl}/tasks/${editTask.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          period_id: Number(editFormData.period_id),
          task_date: editFormData.task_date,
          shift_timeslot_id: Number(editFormData.shift_timeslot_id),
          vehicle_id: Number(editFormData.vehicle_id),
          route: editFormData.route.trim(),
          description: editFormData.description.trim(),
        }),
      });

      if (!response.ok) {
        setSubmitMessage({ type: "error", text: `Gagal memperbarui task (${response.status})` });
        return;
      }

      const updatedTask = (await response.json().catch(() => null)) as TaskItem | null;
      setTasks((current) =>
        current.map((task) => (task.id === editTask.id ? { ...task, ...(updatedTask ?? editFormData), id: task.id } : task))
      );
      setSubmitMessage({ type: "success", text: "Task berhasil diperbarui." });
      closeEditModal();
    } catch {
      setSubmitMessage({ type: "error", text: "Tidak bisa terhubung ke server backend." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex w-full items-center gap-3 md:max-w-xl">
            <div className="relative w-full">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari Rencana"
                className="h-12 w-full rounded-full border border-gray-300 bg-white px-5 pr-11 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
              />
              <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            </div>
            <button
              type="button"
              className="h-12 rounded-full bg-[#a21928] px-9 text-sm font-semibold text-white transition hover:bg-[#8d1421]"
            >
              Cari
            </button>
          </div>

          <Link
            href="/dashboard/laporan/buat-issue"
            className="inline-flex h-12 items-center rounded-full bg-[#a21928] px-8 text-sm font-semibold text-white transition hover:bg-[#8d1421]"
          >
            Buat Rencana
          </Link>
        </div>

        {isLoading && (
          <div className="rounded-2xl bg-white p-6 text-sm text-gray-600 shadow-sm">Memuat data laporan...</div>
        )}

        {error && !isLoading && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">{error}</div>
        )}

        {shiftTimeslotError && !isShiftTimeslotsLoading && (
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-6 text-sm text-yellow-800">
            {shiftTimeslotError}
          </div>
        )}

        {referenceError && !isReferenceLoading && (
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-6 text-sm text-yellow-800">
            {referenceError}
          </div>
        )}

        {submitMessage && (
          <div
            className={`rounded-2xl border p-4 text-sm ${
              submitMessage.type === "success"
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {submitMessage.text}
          </div>
        )}

        {!isLoading && !error && filteredTasks.length === 0 && (
          <div className="rounded-2xl bg-white p-6 text-sm text-gray-600 shadow-sm">Belum ada data laporan.</div>
        )}

        {!isLoading && !error &&
          filteredTasks.map((task) => (
            <article key={task.id} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-5 flex flex-col gap-3 border-b border-gray-200 pb-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{task.task_date}</p>
                  <p className="mt-1 text-xs text-gray-500">{task.staff_name}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                    {getShiftLabel(task.shift_timeslot_id)}
                  </span>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                    {task.vehicle_name}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditModal(task)}
                    className="rounded-full border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(task.id)}
                    className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={isSubmitting}
                  >
                    Hapus
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Rute</p>
                  <p className="mt-1 text-sm leading-6 text-gray-700">{task.route}</p>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Sasaran</p>
                  <p className="mt-1 text-sm leading-6 text-gray-700">{task.description}</p>
                </div>
              </div>
            </article>
          ))}

        {isEditModalOpen && editTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-gray-500">Edit Task</p>
                  <h2 className="mt-1 text-2xl font-semibold text-gray-900">{editTask.task_date}</h2>
                </div>
                <button type="button" onClick={closeEditModal} className="text-sm text-gray-500 hover:text-gray-900">
                  Tutup
                </button>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm text-gray-600">Periode</span>
                  <select
                    value={editFormData.period_id}
                    onChange={(event) =>
                      setEditFormData((current) => ({ ...current, period_id: Number(event.target.value) }))
                    }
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

                <label className="block">
                  <span className="mb-2 block text-sm text-gray-600">Tanggal Task</span>
                  <input
                    type="date"
                    value={editFormData.task_date}
                    onChange={(event) => setEditFormData((current) => ({ ...current, task_date: event.target.value }))}
                    className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm text-gray-600">Shift Timeslot</span>
                  <select
                    value={editFormData.shift_timeslot_id}
                    onChange={(event) =>
                      setEditFormData((current) => ({ ...current, shift_timeslot_id: Number(event.target.value) }))
                    }
                    className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                  >
                    <option value="">Pilih shift timeslot</option>
                    {shiftTimeslots.map((timeslot) => (
                      <option key={timeslot.id} value={timeslot.id}>
                        {getShiftLabel(timeslot.id)} | {timeslot.start_time} - {timeslot.end_time}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm text-gray-600">Kendaraan</span>
                  <select
                    value={editFormData.vehicle_id}
                    onChange={(event) =>
                      setEditFormData((current) => ({ ...current, vehicle_id: Number(event.target.value) }))
                    }
                    className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                  >
                    <option value="">Pilih kendaraan</option>
                    {vehicles.map((vehicle) => (
                      <option key={vehicle.id} value={vehicle.id}>
                        {vehicle.description || vehicle.no_police || `Vehicle ${vehicle.id}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="mt-4 block">
                <span className="mb-2 block text-sm text-gray-600">Rute</span>
                <textarea
                  rows={3}
                  value={editFormData.route}
                  onChange={(event) => setEditFormData((current) => ({ ...current, route: event.target.value }))}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                />
              </label>

              <label className="mt-4 block">
                <span className="mb-2 block text-sm text-gray-600">Sasaran</span>
                <textarea
                  rows={3}
                  value={editFormData.description}
                  onChange={(event) => setEditFormData((current) => ({ ...current, description: event.target.value }))}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                />
              </label>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleUpdateTask}
                  disabled={isSubmitting}
                  className="flex-1 rounded-lg bg-[#a21928] py-2 text-sm font-medium text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>

              <p className="mt-4 text-xs text-gray-500">
                Shift yang dipilih akan tampil sebagai {""}
                <span className="font-medium text-gray-700">Shift 1 sampai Shift 6</span> sesuai id timeslot.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
