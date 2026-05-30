"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

const DUMMY_STAFF_ID = 2;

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

type VehicleListResponse = {
  data: VehicleItem[];
  totaldata: number;
  totalpages: number;
  page: number;
  limit: number;
};

type ShiftTimeslot = {
  id: number;
  shift_config_id: number;
  ploug_number: number;
  start_time: string;
  end_time: string;
  created_at: string;
};

export default function BuatIssuePage() {
  const router = useRouter();

  const [eventDate, setEventDate] = useState("");
  const [selectedShiftTimeslotId, setSelectedShiftTimeslotId] = useState<number | "">("");
  const [routeValue, setRouteValue] = useState("");
  const [description, setDescription] = useState("");
  const [selectedPeriodId, setSelectedPeriodId] = useState<number | "">("");
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | "">("");

  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [vehicles, setVehicles] = useState<VehicleItem[]>([]);
  const [shiftTimeslots, setShiftTimeslots] = useState<ShiftTimeslot[]>([]);
  const [currentStaffId, setCurrentStaffId] = useState<number | null>(null);

  const [loadingPeriods, setLoadingPeriods] = useState(true);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [loadingUser, setLoadingUser] = useState(true);
  const [loadingShiftTimeslots, setLoadingShiftTimeslots] = useState(true);

  const [periodError, setPeriodError] = useState<string | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [shiftTimeslotError, setShiftTimeslotError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://20.205.25.123:8000").replace(/\/+$/, "");
  const currentYear = new Date().getFullYear();

  const periodsCurrentYear = useMemo(() => {
    return periods
      .filter((period) => period.year === currentYear)
      .sort((a, b) => b.month - a.month);
  }, [periods, currentYear]);

  useEffect(() => {
    const loadReferences = async () => {
      if (!apiBaseUrl) {
        setPeriodError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
        setVehicleError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
        setUserError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
        setShiftTimeslotError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
        setLoadingPeriods(false);
        setLoadingVehicles(false);
        setLoadingUser(false);
        setLoadingShiftTimeslots(false);
        return;
      }

      const token = localStorage.getItem("gilar_access_token");
      setCurrentStaffId(DUMMY_STAFF_ID);
      localStorage.setItem("gilar_profile_id", String(DUMMY_STAFF_ID));

      if (!token) {
        setPeriodError("Token login tidak ditemukan.");
        setVehicleError("Token login tidak ditemukan.");
        setUserError("Token login tidak ditemukan.");
        setShiftTimeslotError("Token login tidak ditemukan.");
        setLoadingPeriods(false);
        setLoadingVehicles(false);
        setLoadingUser(false);
        setLoadingShiftTimeslots(false);
        return;
      }

      setLoadingPeriods(true);
      setLoadingVehicles(true);
      setLoadingUser(true);
      setLoadingShiftTimeslots(true);
      setPeriodError(null);
      setVehicleError(null);
      setUserError(null);
      setShiftTimeslotError(null);

      try {
        const [periodResult, vehicleResult, shiftTimeslotResult] = await Promise.allSettled([
          fetch(`${apiBaseUrl}/periods`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${apiBaseUrl}/vehicles`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${apiBaseUrl}/shift-timeslots`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (periodResult.status === "rejected") {
          setPeriodError("Tidak bisa terhubung ke server backend untuk data periode.");
        } else if (!periodResult.value.ok) {
          setPeriodError("Gagal mengambil data periode.");
        } else {
          const periodData = (await periodResult.value.json()) as PeriodOption[];
          const normalizedPeriods = Array.isArray(periodData) ? periodData : [];
          setPeriods(normalizedPeriods);

          const yearPeriods = normalizedPeriods
            .filter((period) => period.year === currentYear)
            .sort((a, b) => b.month - a.month);

          const defaultPeriod = yearPeriods.find((period) => period.is_active) ?? yearPeriods[0] ?? null;
          setSelectedPeriodId(defaultPeriod?.id ?? "");

          if (yearPeriods.length === 0) {
            setPeriodError(`Tidak ada periode untuk tahun ${currentYear}.`);
          }
        }

        if (vehicleResult.status === "rejected") {
          setVehicleError("Tidak bisa terhubung ke server backend untuk data kendaraan.");
        } else if (!vehicleResult.value.ok) {
          setVehicleError("Gagal mengambil data kendaraan.");
        } else {
          const vehicleData = (await vehicleResult.value.json()) as VehicleListResponse;
          const list = Array.isArray(vehicleData.data) ? vehicleData.data : [];
          setVehicles(list);
        }

        if (shiftTimeslotResult.status === "rejected") {
          setShiftTimeslotError("Tidak bisa terhubung ke server backend untuk data shift timeslot.");
        } else if (!shiftTimeslotResult.value.ok) {
          setShiftTimeslotError("Gagal mengambil data shift timeslot.");
        } else {
          const shiftTimeslotData = (await shiftTimeslotResult.value.json()) as ShiftTimeslot[];
          const list = Array.isArray(shiftTimeslotData) ? shiftTimeslotData : [];
          setShiftTimeslots(list);
        }

        setUserError(null);
      } catch {
        // Errors are handled per-endpoint above; avoid overriding unrelated status.
      } finally {
        setLoadingPeriods(false);
        setLoadingVehicles(false);
        setLoadingUser(false);
        setLoadingShiftTimeslots(false);
      }
    };

    loadReferences();
  }, [apiBaseUrl, currentYear]);

  const handleSubmit = async () => {
    if (!apiBaseUrl) {
      setSubmitMessage({ type: "error", text: "Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local." });
      return;
    }

    if (!selectedPeriodId) {
      setSubmitMessage({ type: "error", text: "Periode wajib dipilih." });
      return;
    }

    if (!eventDate) {
      setSubmitMessage({ type: "error", text: "Tanggal kegiatan wajib diisi." });
      return;
    }

    if (!selectedShiftTimeslotId) {
      setSubmitMessage({ type: "error", text: "Shift timeslot wajib dipilih." });
      return;
    }

    if (!selectedVehicleId) {
      setSubmitMessage({ type: "error", text: "Kendaraan wajib dipilih." });
      return;
    }

    if (!routeValue.trim()) {
      setSubmitMessage({ type: "error", text: "Isi laporan (route) wajib diisi." });
      return;
    }

    if (!currentStaffId) {
      setSubmitMessage({ type: "error", text: "Staff user tidak ditemukan. Silakan login ulang." });
      return;
    }

    const token = localStorage.getItem("gilar_access_token");
    if (!token) {
      setSubmitMessage({ type: "error", text: "Token login tidak valid, silakan login ulang." });
      return;
    }

    setIsSubmitting(true);
    setSubmitMessage(null);

    try {
      const payload = {
        period_id: Number(selectedPeriodId),
        task_date: eventDate,
        shift_timeslot_id: Number(selectedShiftTimeslotId),
        vehicle_id: Number(selectedVehicleId),
        route: routeValue.trim(),
        description: description.trim(),
        staff_id: currentStaffId,
      };

      const response = await fetch(`${apiBaseUrl}/tasks`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        let errorMsg = `Gagal menyimpan rencana kegiatan (${response.status})`;

        if (errorData.detail) {
          if (Array.isArray(errorData.detail)) {
            errorMsg = errorData.detail
              .map((err: { msg?: string }) => err.msg || "Validasi gagal")
              .join(", ");
          } else if (typeof errorData.detail === "string") {
            errorMsg = errorData.detail;
          }
        }

        setSubmitMessage({ type: "error", text: errorMsg });
        return;
      }

      setSubmitMessage({ type: "success", text: "Rencana kegiatan berhasil disimpan!" });
      setTimeout(() => {
        router.push("/dashboard/laporan");
      }, 1200);
    } catch (error) {
      setSubmitMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan rencana kegiatan.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-5xl rounded-3xl bg-white/80 p-6 shadow-sm md:p-10">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">Buat Rencana Kegiatan</p>
            <h1 className="mt-2 text-3xl font-bold text-gray-900">Buat Rencana Kegiatan</h1>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="h-11 rounded-full bg-[#a21928] px-7 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Menyimpan..." : "Simpan Rencana"}
          </button>
        </div>

        {submitMessage && (
          <div
            className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
              submitMessage.type === "success"
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {submitMessage.text}
          </div>
        )}

        <section className="rounded-2xl border border-gray-200 bg-white p-5 md:p-8">
          <h2 className="text-lg font-semibold text-gray-900">Rencana Kegiatan</h2>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm text-gray-600">Periode</span>
              <select
                value={selectedPeriodId}
                onChange={(event) => setSelectedPeriodId(event.target.value ? Number(event.target.value) : "")}
                disabled={loadingPeriods || periodsCurrentYear.length === 0}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20 disabled:cursor-not-allowed disabled:bg-gray-100"
              >
                <option value="">Pilih periode</option>
                {periodsCurrentYear.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.year}-{String(period.month).padStart(2, "0")} {period.description}
                  </option>
                ))}
              </select>
              {loadingPeriods && <p className="mt-2 text-xs text-gray-500">Memuat data periode...</p>}
              {periodError && <p className="mt-2 text-xs text-red-600">{periodError}</p>}
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-gray-600">Kendaraan</span>
              <select
                value={selectedVehicleId}
                onChange={(event) => setSelectedVehicleId(event.target.value ? Number(event.target.value) : "")}
                disabled={loadingVehicles}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20 disabled:cursor-not-allowed disabled:bg-gray-100"
              >
                <option value="">Pilih kendaraan</option>
                {vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.description || "Tanpa deskripsi"}
                  </option>
                ))}
              </select>
              {loadingVehicles && <p className="mt-2 text-xs text-gray-500">Memuat data kendaraan...</p>}
              {vehicleError && <p className="mt-2 text-xs text-red-600">{vehicleError}</p>}
            </label>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm text-gray-600">Tanggal Kegiatan</span>
              <input
                type="date"
                value={eventDate}
                onChange={(event) => setEventDate(event.target.value)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-gray-600">Shift</span>
              <select
                value={selectedShiftTimeslotId}
                onChange={(event) => setSelectedShiftTimeslotId(event.target.value ? Number(event.target.value) : "")}
                disabled={loadingShiftTimeslots}
                className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20 disabled:cursor-not-allowed disabled:bg-gray-100"
              >
                <option value="">Waktu Shift</option>
                {shiftTimeslots.map((timeslot) => (
                  <option key={timeslot.id} value={timeslot.id}>
                    {timeslot.start_time} - {timeslot.end_time}
                  </option>
                ))}
              </select>
              {loadingShiftTimeslots && <p className="mt-2 text-xs text-gray-500">Memuat data shift timeslot...</p>}
              {shiftTimeslotError && <p className="mt-2 text-xs text-red-600">{shiftTimeslotError}</p>}
            </label>
          </div>

          <label className="mt-5 block">
            <span className="mb-2 block text-sm text-gray-600">Rute</span>
            <textarea
              rows={4}
              placeholder="Tuliskan route kegiatan"
              value={routeValue}
              onChange={(event) => setRouteValue(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
            />
          </label>

          <label className="mt-5 block">
            <span className="mb-2 block text-sm text-gray-600">Sasaran</span>
            <textarea
              rows={4}
              placeholder="Tuliskan Sasaran"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
            />
          </label>

          {loadingUser && <p className="mt-3 text-xs text-gray-500">Memuat profil staff dummy...</p>}
          {userError && <p className="mt-3 text-xs text-red-600">{userError}</p>}
        </section>
      </div>
    </div>
  );
}
