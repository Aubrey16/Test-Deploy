"use client";

import { useEffect, useMemo, useState } from "react";
import { Trash2, Edit2 } from "lucide-react";

type PeriodeItem = {
  id: number;
  year: number;
  month: number;
  description: string;
  is_active: boolean;
  created_at: string;
};

type CreatePeriodePayload = {
  year: number;
  month: number;
  description: string;
  is_active: boolean;
};

export default function PeriodePage() {
  const [periodes, setPeriodes] = useState<PeriodeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [formData, setFormData] = useState<CreatePeriodePayload>({
    year: new Date().getFullYear(),
    month: 1,
    description: "",
    is_active: false,
  });
  const [editingId, setEditingId] = useState<number | null>(null);

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");
  const token = useMemo(() => localStorage.getItem("gilar_access_token"), []);

  const fetchPeriodes = async () => {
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

      const response = await fetch(`${apiBaseUrl}/periods`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        setError(`Failed to fetch periodes: ${response.status}`);
        return;
      }

      const data = (await response.json()) as PeriodeItem[];
      setPeriodes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPeriodes();
  }, [apiBaseUrl, token]);

  const handleSubmit = async () => {
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!apiBaseUrl || !token) {
      setSubmitError("Not configured or authenticated");
      return;
    }

    if (!formData.description.trim()) {
      setSubmitError("Deskripsi wajib diisi.");
      return;
    }

    if (formData.month < 1 || formData.month > 12) {
      setSubmitError("Bulan harus antara 1 dan 12.");
      return;
    }

    try {
      setIsSubmitting(true);

      const method = editingId ? "PUT" : "POST";
      const url = editingId ? `${apiBaseUrl}/periods/${editingId}` : `${apiBaseUrl}/periods`;

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        const message = errorBody?.detail ?? `Failed (${response.status})`;
        setSubmitError(Array.isArray(message) ? message[0]?.msg ?? String(message) : String(message));
        return;
      }

      setSubmitSuccess(editingId ? "Periode berhasil diperbarui." : "Periode berhasil ditambahkan.");
      setIsModalOpen(false);
      setEditingId(null);
      setFormData({
        year: new Date().getFullYear(),
        month: 1,
        description: "",
        is_active: false,
      });
      await fetchPeriodes();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (periode: PeriodeItem) => {
    setEditingId(periode.id);
    setFormData({
      year: periode.year,
      month: periode.month,
      description: periode.description,
      is_active: periode.is_active,
    });
    setSubmitError(null);
    setSubmitSuccess(null);
    setIsModalOpen(true);
  };

  const handleDelete = async (periodeId: number) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus periode ini?")) return;

    if (!apiBaseUrl || !token) {
      setError("Not configured or authenticated");
      return;
    }

    try {
      const response = await fetch(`${apiBaseUrl}/periods/${periodeId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        setError(`Gagal menghapus periode: ${response.status}`);
        return;
      }

      setError(null);
      await fetchPeriodes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setFormData({
      year: new Date().getFullYear(),
      month: 1,
      description: "",
      is_active: false,
    });
    setSubmitError(null);
  };

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Periode</h1>
            <p className="mt-2 text-sm text-gray-600">Kelola data periode untuk sistem.</p>
          </div>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="h-11 rounded-full bg-[#a21928] px-6 text-sm font-semibold text-white transition hover:bg-[#8d1421]"
          >
            Tambah Periode
          </button>
        </div>

        {error && !isModalOpen && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {submitSuccess && <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">{submitSuccess}</div>}

        {loading && <div className="rounded-2xl bg-white p-6 text-sm text-gray-600 shadow-sm">Memuat data periode...</div>}

        {!loading && !error && periodes.length === 0 && (
          <div className="rounded-2xl bg-white p-6 text-sm text-gray-600 shadow-sm">Belum ada data periode.</div>
        )}

        {!loading && !error && periodes.length > 0 && (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
            <table className="min-w-full text-sm text-gray-700">
              <thead className="bg-gray-100 text-xs uppercase tracking-wider text-gray-600">
                <tr>
                  <th className="px-4 py-3 text-left">Tahun</th>
                  <th className="px-4 py-3 text-left">Bulan</th>
                  <th className="px-4 py-3 text-left">Deskripsi</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {periodes.map((periode) => (
                  <tr key={periode.id} className="border-t border-gray-200">
                    <td className="px-4 py-3">{periode.year}</td>
                    <td className="px-4 py-3">{String(periode.month).padStart(2, "0")}</td>
                    <td className="px-4 py-3">{periode.description}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${periode.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}`}>
                        {periode.is_active ? "Aktif" : "Tidak Aktif"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(periode)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-100 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-200"
                        >
                          <Edit2 className="h-4 w-4" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(periode.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-200"
                        >
                          <Trash2 className="h-4 w-4" />
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="rounded-2xl bg-white p-6 shadow-xl md:max-w-lg">
              <h2 className="text-2xl font-semibold text-gray-900">
                {editingId ? "Edit Periode" : "Tambah Periode"}
              </h2>

              {submitError && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{submitError}</div>}

              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-gray-700">Tahun *</span>
                  <input
                    type="number"
                    min="2000"
                    max="2099"
                    value={formData.year}
                    onChange={(e) => setFormData((current) => ({ ...current, year: Number(e.target.value) }))}
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-gray-700">Bulan *</span>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={formData.month}
                    onChange={(e) => setFormData((current) => ({ ...current, month: Number(e.target.value) }))}
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-gray-700">Deskripsi *</span>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData((current) => ({ ...current, description: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                  />
                </label>

                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData((current) => ({ ...current, is_active: e.target.checked }))}
                    className="h-5 w-5 rounded border-gray-300 text-[#a21928]"
                  />
                  <span className="text-sm font-medium text-gray-700">Aktif</span>
                </label>
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="flex-1 rounded-lg bg-[#a21928] py-2 text-sm font-medium text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? "Menyimpan..." : editingId ? "Perbarui" : "Tambah"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}