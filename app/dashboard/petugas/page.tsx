"use client";

import { useEffect, useMemo, useState } from "react";

type Profile = {
  id: number;
  full_name: string;
  nrp: string;
  surname: string;
  rank_id: number;
  role_id: number;
  status_id: number;
  created_at: string;
  updated_at: string;
};

type ProfileListResponse = {
  data: Profile[];
  totaldata: number;
  totalpages: number;
  page: number;
  limit: number;
};

type CreateProfilePayload = {
  full_name: string;
  nrp: string;
  surname: string;
  rank_id: number;
  role_id: number;
  status_id: number;
};

type RankOption = {
  id: number;
  name: string;
};

type RoleOption = {
  id: number;
  name: string;
};

type StatusOption = {
  id: number;
  name: string;
};

const RANK_OPTIONS: RankOption[] = [
  { id: 2, name: "Bhayangkara Dua" },
  { id: 3, name: "Bhayangkara Satu" },
  { id: 4, name: "Bhayangkara Kepala" },
  { id: 5, name: "Ajun Brigadir Polisi Dua" },
  { id: 6, name: "Ajun Brigadir Polisi Satu" },
  { id: 7, name: "Ajun Brigadir Polisi" },
  { id: 8, name: "Brigadir Polisi Dua" },
  { id: 9, name: "Brigadir Polisi Satu" },
  { id: 10, name: "Brigadir Polisi" },
  { id: 11, name: "Brigadir Polisi Kepala" },
  { id: 12, name: "Ajun Inspektur Polisi Dua" },
  { id: 13, name: "Ajun Inspektur Polisi Satu" },
  { id: 14, name: "Inspektur Polisi Dua" },
  { id: 15, name: "Inspektur Polisi Satu" },
  { id: 16, name: "Ajun Komisaris Polisi" },
  { id: 17, name: "Komisaris Polisi" },
  { id: 18, name: "Ajun Komisaris Besar Polisi" },
  { id: 19, name: "Komisaris Besar Polisi" },
  { id: 20, name: "Brigadir Jenderal Polisi" },
  { id: 21, name: "Inspektur Jenderal Polisi" },
  { id: 22, name: "Komisaris Jenderal Polisi" },
  { id: 23, name: "Jenderal Polisi" },
];

export default function PetugasPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isForbiddenEmptyState, setIsForbiddenEmptyState] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [isRankDropdownOpen, setIsRankDropdownOpen] = useState(false);
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [statuses, setStatuses] = useState<StatusOption[]>([]);
  const [formData, setFormData] = useState<CreateProfilePayload>({
    full_name: "",
    nrp: "",
    surname: "",
    rank_id: 2,
    role_id: 2,
    status_id: 1,
  });

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");

  const token = useMemo(() => localStorage.getItem("gilar_access_token"), []);
  const selectedRankLabel =
    RANK_OPTIONS.find((option) => option.id === formData.rank_id)?.name ?? "Pilih pangkat";

  const getRankLabel = (rankId: number) => {
    return RANK_OPTIONS.find((option) => option.id === rankId)?.name ?? `Rank ${rankId}`;
  };

  const selectedRoleLabel =
    roles.find((option) => option.id === formData.role_id)?.name ?? "Pilih role";

  const getRoleLabel = (roleId: number) => {
    return roles.find((option) => option.id === roleId)?.name ?? `Role ${roleId}`;
  };

  const selectedStatusLabel =
    statuses.find((option) => option.id === formData.status_id)?.name ?? "Pilih status";

  const getStatusLabel = (statusId: number) => {
    return statuses.find((option) => option.id === statusId)?.name ?? `Status ${statusId}`;
  };

  const fetchRoles = async () => {
    if (!apiBaseUrl || !token) return;

    try {
      const url = `${apiBaseUrl}/roles`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        console.error("Roles fetch failed:", response.statusText);
        return;
      }

      const data = await response.json();
      const allRoles = Array.isArray(data) ? data : [];
      const filteredRoles = allRoles
        .filter((role: any) => role.id === 2 || role.id === 3)
        .map((role: any) => ({
          id: role.id,
          name: role.role_name,
        }));
      setRoles(filteredRoles);
    } catch (error) {
      console.error("Error fetching roles:", error);
    }
  };

  const fetchStatuses = async () => {
    if (!apiBaseUrl || !token) return;

    try {
      const url = `${apiBaseUrl}/profile-statuses`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        console.error("Statuses fetch failed:", response.statusText);
        return;
      }

      const data = await response.json();
      const allStatuses = Array.isArray(data) ? data : [];
      const filteredStatuses = allStatuses
        .filter((status: any) => status.id === 1 || status.id === 2)
        .map((status: any) => ({
          id: status.id,
          name: status.status_name,
        }));
      setStatuses(filteredStatuses);
    } catch (error) {
      console.error("Error fetching statuses:", error);
    }
  };

  const fetchProfiles = async () => {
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
      const response = await fetch(`${apiBaseUrl}/profiles?page=1&limit=100`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 403) {
        setProfiles([]);
        setIsForbiddenEmptyState(true);
        setError(null);
        return;
      }

      if (!response.ok) {
        setIsForbiddenEmptyState(false);
        setError(`Failed to fetch profiles: ${response.status}`);
        return;
      }

      const data = (await response.json()) as ProfileListResponse;
      setProfiles(data.data ?? []);
      setIsForbiddenEmptyState(false);
      setError(null);
    } catch (err) {
      setIsForbiddenEmptyState(false);
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfiles();
  }, [apiBaseUrl]);

  useEffect(() => {
    fetchRoles();
    fetchStatuses();
  }, [apiBaseUrl, token]);

  const handleCreateProfile = async () => {
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!apiBaseUrl || !token) {
      setSubmitError("API atau session login tidak tersedia.");
      return;
    }

    if (!formData.full_name.trim() || !formData.nrp.trim()) {
      setSubmitError("Nama lengkap dan NRP wajib diisi.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await fetch(`${apiBaseUrl}/profiles`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: formData.full_name.trim(),
          nrp: formData.nrp.trim(),
          surname: formData.surname.trim(),
          rank_id: Number(formData.rank_id),
          role_id: Number(formData.role_id),
          status_id: Number(formData.status_id),
        }),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const message =
          errorBody?.detail ??
          errorBody?.message ??
          `Gagal menambahkan petugas (${response.status})`;
        setSubmitError(Array.isArray(message) ? message[0]?.msg ?? "Gagal menambahkan petugas." : String(message));
        return;
      }

      setSubmitSuccess("Petugas berhasil ditambahkan.");
      setIsModalOpen(false);
      setFormData({
        full_name: "",
        nrp: "",
        surname: "",
        rank_id: 2,
        role_id: 2,
        status_id: 1,
      });
      await fetchProfiles();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const visibleProfiles = profiles;

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-5xl rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Petugas</h1>
            <p className="mt-2 text-sm text-gray-600">
              Daftar personel / petugas yang terdaftar dalam sistem.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="rounded-lg bg-[#a21928] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8d1421]"
          >
            Tambah Petugas
          </button>
        </div>

        {submitSuccess && (
          <div className="mt-6 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {submitSuccess}
          </div>
        )}

        {loading && (
          <div className="mt-6 rounded-lg bg-blue-50 p-4 text-sm text-blue-700">
            Memuat data petugas...
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            Error: {error}
          </div>
        )}

        {!loading && !error && visibleProfiles.length === 0 && (
          <div className="mt-6 rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">
            {isForbiddenEmptyState ? "Belum ada data." : "Tidak ada data petugas ditemukan."}
          </div>
        )}

        {!loading && !error && visibleProfiles.length > 0 && (
          <div className="mt-6 overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-2 text-left font-semibold">ID</th>
                  <th className="px-4 py-2 text-left font-semibold">Nama Lengkap</th>
                  <th className="px-4 py-2 text-left font-semibold">NRP</th>
                  <th className="px-4 py-2 text-left font-semibold">Surname</th>
                  <th className="px-4 py-2 text-left font-semibold">Pangkat</th>
                  <th className="px-4 py-2 text-left font-semibold">Role</th>
                  <th className="px-4 py-2 text-left font-semibold">Status</th>
                  <th className="px-4 py-2 text-left font-semibold">Dibuat</th>
                </tr>
              </thead>
              <tbody>
                {visibleProfiles.map((profile, idx) => (
                  <tr key={profile.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <td className="border-t border-gray-200 px-4 py-2">{profile.id}</td>
                    <td className="border-t border-gray-200 px-4 py-2">{profile.full_name}</td>
                    <td className="border-t border-gray-200 px-4 py-2">{profile.nrp}</td>
                    <td className="border-t border-gray-200 px-4 py-2">{profile.surname || "-"}</td>
                    <td className="border-t border-gray-200 px-4 py-2">{getRankLabel(profile.rank_id)}</td>
                    <td className="border-t border-gray-200 px-4 py-2">{getRoleLabel(profile.role_id)}</td>
                    <td className="border-t border-gray-200 px-4 py-2">{getStatusLabel(profile.status_id)}</td>
                    <td className="border-t border-gray-200 px-4 py-2">
                      {new Date(profile.created_at).toLocaleDateString("id-ID")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="bg-gray-50 px-4 py-2 text-sm text-gray-600">
              Total: {visibleProfiles.length} petugas
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Tambah Petugas</h2>
                <p className="mt-1 text-sm text-gray-600">Isi data petugas baru sesuai format endpoint.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-sm font-medium text-gray-500 transition hover:text-gray-900"
              >
                Tutup
              </button>
            </div>

            {submitError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {submitError}
              </div>
            )}

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Nama Lengkap</span>
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(event) => setFormData((current) => ({ ...current, full_name: event.target.value }))}
                  className="h-11 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">NRP</span>
                <input
                  type="text"
                  value={formData.nrp}
                  onChange={(event) => setFormData((current) => ({ ...current, nrp: event.target.value }))}
                  className="h-11 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Surname</span>
                <input
                  type="text"
                  value={formData.surname}
                  onChange={(event) => setFormData((current) => ({ ...current, surname: event.target.value }))}
                  className="h-11 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                />
              </label>

              <div className="relative block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Pangkat</span>
                <button
                  type="button"
                  onClick={() => setIsRankDropdownOpen((current) => !current)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{selectedRankLabel}</span>
                  <span className={`transition-transform duration-200 ${isRankDropdownOpen ? "rotate-180" : ""}`}>
                    ▾
                  </span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${
                    isRankDropdownOpen
                      ? "pointer-events-auto translate-y-0 opacity-100"
                      : "pointer-events-none -translate-y-2 opacity-0"
                  }`}
                >
                  <div className="max-h-72 overflow-y-auto py-1">
                    {RANK_OPTIONS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setFormData((current) => ({ ...current, rank_id: option.id }));
                          setIsRankDropdownOpen(false);
                        }}
                        className={`flex w-full items-center px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${
                          formData.rank_id === option.id ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"
                        }`}
                      >
                        {option.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Role</span>
                <button
                  type="button"
                  onClick={() => setIsRoleDropdownOpen((current) => !current)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{selectedRoleLabel}</span>
                  <span className={`transition-transform duration-200 ${isRoleDropdownOpen ? "rotate-180" : ""}`}>
                    ▾
                  </span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${
                    isRoleDropdownOpen
                      ? "pointer-events-auto translate-y-0 opacity-100"
                      : "pointer-events-none -translate-y-2 opacity-0"
                  }`}
                >
                  <div className="max-h-48 overflow-y-auto py-1">
                    {roles.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setFormData((current) => ({ ...current, role_id: option.id }));
                          setIsRoleDropdownOpen(false);
                        }}
                        className={`flex w-full items-center px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${
                          formData.role_id === option.id ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"
                        }`}
                      >
                        {option.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Status</span>
                <button
                  type="button"
                  onClick={() => setIsStatusDropdownOpen((current) => !current)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{selectedStatusLabel}</span>
                  <span className={`transition-transform duration-200 ${isStatusDropdownOpen ? "rotate-180" : ""}`}>
                    ▾
                  </span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${
                    isStatusDropdownOpen
                      ? "pointer-events-auto translate-y-0 opacity-100"
                      : "pointer-events-none -translate-y-2 opacity-0"
                  }`}
                >
                  <div className="max-h-48 overflow-y-auto py-1">
                    {statuses.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setFormData((current) => ({ ...current, status_id: option.id }));
                          setIsStatusDropdownOpen(false);
                        }}
                        className={`flex w-full items-center px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${
                          formData.status_id === option.id ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"
                        }`}
                      >
                        {option.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCreateProfile}
                disabled={isSubmitting}
                className="rounded-lg bg-[#a21928] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan Petugas"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
