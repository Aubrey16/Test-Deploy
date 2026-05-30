"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type PlougItem = {
  id: number;
  profile_id: number;
  period_id: number;
  group_id: number;
  ploug_number: number;
  desc: string;
  ploug_leader_id: number;
  created_at: string;
  updated_at: string;
};

type GroupedPlougItem = PlougItem & {
  petugas_count: number;
  itemIds: number[];
  profileIds: number[];
  profileToPlougIdMap: Record<number, number>;
};

type ProfileOption = {
  id: number;
  full_name: string;
  role_id: number | null;
};

type ProfileListResponse = {
  data: ProfileOption[];
  totaldata: number;
  totalpages: number;
  page: number;
  limit: number;
};

type ReguItem = {
  id: number;
  profile_id: number;
  period_id: number;
  leader_id: number;
  desc: string;
};

type PeriodOption = {
  id: number;
  year: number;
  month: number;
  description: string;
  is_active: boolean;
  created_at: string;
};

type CreatePlougPayload = {
  period_id: number;
  group_id: number;
  ploug_number: number;
  desc: string;
  ploug_leader_id: number;
};

type PlougMemberItem = {
  ploug_id: number;
  profile_id: number;
  is_leader: number;
  id: number;
  created_at: string;
};

type GroupMemberItem = {
  group_id: number;
  profile_id: number;
  is_leader: number;
  id: number;
  created_at: string;
};

export default function PlougPage() {
  const [ploug, setPloug] = useState<PlougItem[]>([]);
  const [plougMembers, setPlougMembers] = useState<PlougMemberItem[]>([]);
  const [plougMembersByPlougId, setPlougMembersByPlougId] = useState<Record<number, PlougMemberItem[]>>({});
  const [groupMembers, setGroupMembers] = useState<GroupMemberItem[]>([]);
  const [plougMemberCounts, setPlougMemberCounts] = useState<Record<number, number>>({});
  const [regu, setRegu] = useState<ReguItem[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingPlougGroup, setEditingPlougGroup] = useState<GroupedPlougItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [isGroupDropdownOpen, setIsGroupDropdownOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isLeaderDropdownOpen, setIsLeaderDropdownOpen] = useState(false);
  const [selectedProfileIds, setSelectedProfileIds] = useState<number[]>([]);
  const [selectedPlougId, setSelectedPlougId] = useState<number | null>(null);
  const [selectedPeriodId, setSelectedPeriodId] = useState<number | "">("");
  const [formData, setFormData] = useState<CreatePlougPayload>({
    period_id: 0,
    group_id: 0,
    ploug_number: 1,
    desc: "",
    ploug_leader_id: 0,
  });

  const apiBaseUrl = typeof window !== "undefined" ? (localStorage.getItem("API_BASE_URL") ?? "http://20.205.25.123:8000").replace(/\/+$/, "") : "http://20.205.25.123:8000";
  const token = useMemo(() => (typeof window !== "undefined" ? localStorage.getItem("gilar_access_token") : null), []);

  const fetchPloug = async (periodId: number) => {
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

      const response = await fetch(`${apiBaseUrl}/plougs?period_id=${periodId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        setError(`Failed to fetch ploug: ${response.status}`);
        return;
      }

      const data = (await response.json()) as PlougItem[];
      const normalized = Array.isArray(data) ? data : [];
      setPloug(normalized);

      const counts = await Promise.all(
        normalized.map(async (item) => {
          try {
            const memberResponse = await fetch(`${apiBaseUrl}/ploug-members?ploug_id=${item.id}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (!memberResponse.ok) return [item.id, 0] as const;
            const members = (await memberResponse.json()) as PlougMemberItem[];
            const normalizedMembers = Array.isArray(members) ? members : [];
            setPlougMembersByPlougId((current) => ({
              ...current,
              [item.id]: normalizedMembers,
            }));
            return [item.id, normalizedMembers.length] as const;
          } catch {
            return [item.id, 0] as const;
          }
        })
      );

      setPlougMemberCounts(Object.fromEntries(counts));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const fetchPlougMembers = async (plougId: number) => {
    if (!apiBaseUrl || !token) return [];

    try {
      const response = await fetch(`${apiBaseUrl}/ploug-members?ploug_id=${plougId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) return [];

      const data = (await response.json()) as PlougMemberItem[];
      const normalized = Array.isArray(data) ? data : [];
      setPlougMembers(normalized);
      return normalized;
    } catch (err) {
      console.error("Error fetching ploug members:", err);
      return [];
    }
  };

  const fetchGroupMembers = async () => {
    if (!apiBaseUrl || !token) return;

    try {
      const response = await fetch(`${apiBaseUrl}/group-members`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) return;

      const data = (await response.json()) as GroupMemberItem[];
      setGroupMembers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching group members:", err);
    }
  };

  const fetchRegu = async () => {
    if (!apiBaseUrl || !token) return;

    try {
      const response = await fetch(`${apiBaseUrl}/groups`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) return;

      const data = (await response.json()) as ReguItem[];
      setRegu(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error fetching regu:", error);
    }
  };

  const fetchProfiles = async () => {
    if (!apiBaseUrl || !token) return;

    try {
      const response = await fetch(`${apiBaseUrl}/profiles?page=1&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) return;

      const data = (await response.json()) as ProfileListResponse;
      const options = (data.data ?? []).filter((profile) => profile.role_id !== null && [2, 3].includes(profile.role_id ?? 0));
      setProfiles(options);
    } catch (err) {
      console.error("Error fetching profiles:", err);
    }
  };

  const fetchPeriods = async () => {
    if (!apiBaseUrl || !token) return;

    try {
      const response = await fetch(`${apiBaseUrl}/periods`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) return;

      const data = (await response.json()) as PeriodOption[];
      setPeriods(Array.isArray(data) ? data : []);
      if (selectedPeriodId) return;
      const year2026Periods = (Array.isArray(data) ? data : []).filter((p) => p.year === 2026);
      const defaultPeriod = year2026Periods.find((p) => p.is_active) || year2026Periods[0];
      setSelectedPeriodId(defaultPeriod?.id ?? "");
    } catch (err) {
      console.error("Error fetching periods:", err);
    }
  };

  useEffect(() => {
    fetchRegu();
    fetchProfiles();
    fetchPeriods();
    fetchGroupMembers();
  }, [apiBaseUrl, token]);

  useEffect(() => {
    if (!selectedPeriodId) return;
    fetchPloug(Number(selectedPeriodId));
  }, [selectedPeriodId]);

  const groupedRegu = useMemo(() => {
    const grouped = new Map<string, ReguItem>();

    regu.forEach((item) => {
      const key = `${item.leader_id}-${item.period_id}`;
      if (!grouped.has(key)) {
        grouped.set(key, item);
      }
    });

    return Array.from(grouped.values());
  }, [regu]);

  const filteredReguOptions = useMemo(() => {
    if (!selectedPeriodId) return groupedRegu;
    return groupedRegu.filter((item) => item.period_id === Number(selectedPeriodId));
  }, [groupedRegu, selectedPeriodId]);

  const groupedPloug = useMemo(() => {
    const grouped = new Map<string, { item: PlougItem; count: number; itemIds: number[]; profileIds: number[]; profileToPlougIdMap: Record<number, number> }>();

    ploug.forEach((item) => {
      const key = `${item.group_id}-${item.ploug_leader_id}-${item.period_id}-${item.ploug_number}-${item.desc}`;

      if (grouped.has(key)) {
        const existing = grouped.get(key)!;
        existing.count += 1;
        existing.itemIds.push(item.id);
        existing.profileIds.push(item.profile_id);
        existing.profileToPlougIdMap[item.profile_id] = item.id;
      } else {
        grouped.set(key, {
          item,
          count: 1,
          itemIds: [item.id],
          profileIds: [item.profile_id],
          profileToPlougIdMap: { [item.profile_id]: item.id },
        });
      }
    });

    return Array.from(grouped.values()).map(
      (entry) =>
        ({
          ...entry.item,
          petugas_count: entry.count,
          itemIds: entry.itemIds,
          profileIds: Array.from(new Set(entry.profileIds)),
          profileToPlougIdMap: entry.profileToPlougIdMap,
        } as GroupedPlougItem)
    );
  }, [ploug]);

  const assignedMemberProfileIds = useMemo(() => {
    return new Set(
      Object.values(plougMembersByPlougId)
        .flat()
        .map((member) => member.profile_id)
    );
  }, [plougMembersByPlougId]);

  const assignedLeaderProfileIds = useMemo(() => {
    return new Set(
      Object.values(plougMembersByPlougId)
        .flat()
        .filter((member) => member.is_leader === 1)
        .map((member) => member.profile_id)
    );
  }, [plougMembersByPlougId]);

  const selectedGroup = groupedRegu.find((item) => item.id === formData.group_id) ?? null;

  const groupMemberIds = useMemo(() => {
    if (!selectedGroup) return [];

    const members = groupMembers
      .filter((item) => item.group_id === selectedGroup.id)
      .map((item) => item.profile_id);

    if (!members.includes(selectedGroup.leader_id)) {
      members.push(selectedGroup.leader_id);
    }

    return Array.from(new Set(members));
  }, [groupMembers, selectedGroup]);

  const groupProfiles = useMemo(() => {
    return profiles.filter((p) => groupMemberIds.includes(p.id));
  }, [profiles, groupMemberIds]);

  const availableGroupProfiles = useMemo(() => {
    const selectedMemberIds = new Set([formData.ploug_leader_id, ...selectedProfileIds].filter(Boolean));

    return groupProfiles.filter((profile) => {
      if (selectedMemberIds.has(profile.id)) {
        return true;
      }

      const assignedElsewhere = assignedMemberProfileIds.has(profile.id) || assignedLeaderProfileIds.has(profile.id);
      return !assignedElsewhere;
    });
  }, [assignedLeaderProfileIds, assignedMemberProfileIds, formData.ploug_leader_id, groupProfiles, selectedProfileIds]);

  const formatPeriodLabel = (periodId: number) => {
    const period = periods.find((item) => item.id === periodId);
    if (!period) return "Periode tidak ditemukan";

    return `${period.year}-${String(period.month).padStart(2, "0")} ${period.description}`;
  };

  const selectedGroupLabel = selectedGroup ? `${selectedGroup.desc || `Regu ${selectedGroup.id}`} - ${formatPeriodLabel(selectedGroup.period_id)}` : "Pilih regu";
  const selectedProfileLabels = selectedProfileIds
    .map((profileId) => profiles.find((profile) => profile.id === profileId)?.full_name)
    .filter(Boolean) as string[];
  const selectedLeaderLabel = profiles.find((p) => p.id === formData.ploug_leader_id)?.full_name ?? "Pilih ketua ploug";

  const resetPlougForm = () => {
    setSelectedProfileIds([]);
    setSelectedPlougId(null);
    setFormData({
      period_id: 0,
      group_id: 0,
      ploug_number: 1,
      desc: "",
      ploug_leader_id: 0,
    });
  };

  const openCreateModal = () => {
    setModalMode("create");
    setEditingPlougGroup(null);
    setSubmitError(null);
    setSubmitSuccess(null);
    resetPlougForm();
    setIsModalOpen(true);
  };

  const openEditModal = async (group: GroupedPlougItem) => {
    setModalMode("edit");
    setEditingPlougGroup(group);
    setSubmitError(null);
    setSubmitSuccess(null);

    const firstPlougId = group.itemIds[0];
    setSelectedPlougId(firstPlougId);

    const members = await fetchPlougMembers(firstPlougId);

    setFormData({
      period_id: group.period_id,
      group_id: group.group_id,
      ploug_number: group.ploug_number,
      desc: group.desc,
      ploug_leader_id: group.ploug_leader_id,
    });
    const memberProfileIds = members.map((member) => member.profile_id);
    const selectedMemberIds = memberProfileIds.filter((id) => id !== group.ploug_leader_id);
    setSelectedProfileIds(selectedMemberIds);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingPlougGroup(null);
    setModalMode("create");
    setSubmitError(null);
    resetPlougForm();
    setIsGroupDropdownOpen(false);
    setIsProfileDropdownOpen(false);
    setIsLeaderDropdownOpen(false);
  };

  const handleToggleProfile = (profileId: number) => {
    setSelectedProfileIds((current) => {
      if (current.includes(profileId)) {
        return current.filter((id) => id !== profileId);
      }

      return [...current, profileId];
    });

    if (formData.ploug_leader_id === profileId) {
      setFormData((current) => ({ ...current, ploug_leader_id: 0 }));
    }
  };

  const handleToggleLeader = (leaderId: number) => {
    setFormData((current) => ({ ...current, ploug_leader_id: leaderId }));
    setSelectedProfileIds((current) => current.filter((id) => id !== leaderId));
  };

  const handleDeletePlougGroup = async (group: GroupedPlougItem) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus ploug ini?")) {
      return;
    }

    if (!apiBaseUrl || !token) {
      setSubmitError("Not configured or authenticated");
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitError(null);
      setSubmitSuccess(null);

      const responses = await Promise.all(
        group.itemIds.map((plougId) =>
          fetch(`${apiBaseUrl}/plougs/${plougId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      );

      const failed = responses.find((response) => !response.ok);
      if (failed) {
        setSubmitError(`Gagal menghapus ploug (${failed.status})`);
        return;
      }

      setSubmitSuccess("Ploug berhasil dihapus.");
      if (selectedPeriodId) {
        await fetchPloug(Number(selectedPeriodId));
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitPloug = async () => {
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!apiBaseUrl || !token) {
      setSubmitError("Not configured or authenticated");
      return;
    }

    if (formData.group_id === 0) {
      setSubmitError("Regu wajib dipilih.");
      return;
    }

    if (formData.ploug_leader_id === 0) {
      setSubmitError("Ketua ploug wajib dipilih.");
      return;
    }

    if (formData.ploug_number <= 0) {
      setSubmitError("Nomor ploug wajib diisi.");
      return;
    }

    if (!selectedGroup) {
      setSubmitError("Regu wajib dipilih.");
      return;
    }

    try {
      setIsSubmitting(true);

      const periodId = selectedGroup.period_id;

      if (modalMode === "create") {
        const plougResponse = await fetch(`${apiBaseUrl}/plougs`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            profile_id: formData.ploug_leader_id,
            period_id: periodId,
            group_id: formData.group_id,
            ploug_number: formData.ploug_number,
            desc: formData.desc.trim(),
            ploug_leader_id: formData.ploug_leader_id,
          }),
        });

        if (!plougResponse.ok) {
          const errorBody = await plougResponse.json().catch(() => null);
          const message = errorBody?.detail ?? errorBody?.message ?? `Gagal menambahkan ploug (${plougResponse.status})`;
          setSubmitError(Array.isArray(message) ? message[0]?.msg ?? "Gagal menambahkan ploug." : String(message));
          return;
        }

        const createdPloug = await plougResponse.json();
        const plougId = createdPloug.id;

        const uniqueMemberIds = Array.from(new Set([formData.ploug_leader_id, ...selectedProfileIds]));
        const memberPayloads = uniqueMemberIds.map((profileId) => ({
          ploug_id: plougId,
          profile_id: profileId,
          is_leader: profileId === formData.ploug_leader_id ? 1 : 0,
        }));

        const memberResponses = await Promise.all(
          memberPayloads.map((payload) =>
            fetch(`${apiBaseUrl}/ploug-members`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(payload),
            })
          )
        );

        const memberFailed = memberResponses.find((response) => !response.ok);
        if (memberFailed) {
          await fetch(`${apiBaseUrl}/plougs/${plougId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
          setSubmitError("Gagal menambahkan member. Ploug gagal dibuat.");
          return;
        }

        setSubmitSuccess(`Ploug berhasil ditambahkan untuk ${selectedProfileIds.length} petugas.`);
      } else if (editingPlougGroup && selectedPlougId) {
        const plougResponse = await fetch(`${apiBaseUrl}/plougs/${selectedPlougId}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            profile_id: formData.ploug_leader_id,
            period_id: periodId,
            group_id: formData.group_id,
            desc: formData.desc.trim(),
            ploug_leader_id: formData.ploug_leader_id,
          }),
        });

        if (!plougResponse.ok) {
          setSubmitError(`Gagal update ploug (${plougResponse.status})`);
          return;
        }

        const selectedMemberIds = Array.from(new Set([formData.ploug_leader_id, ...selectedProfileIds]));
        const oldProfileIds = plougMembers.map((member) => member.profile_id);
        const profilesToAdd = selectedMemberIds.filter((id) => !oldProfileIds.includes(id));
        const profilesToRemove = oldProfileIds.filter((id) => !selectedMemberIds.includes(id));

        if (profilesToRemove.length > 0) {
          await fetchPlougMembers(selectedPlougId);
          const memberMap = new Map(plougMembers.map((m) => [m.profile_id, m.id]));

          const deleteResponses = await Promise.all(
            profilesToRemove.map((profileId) => {
              const memberId = memberMap.get(profileId);
              if (!memberId) {
                return Promise.resolve({ ok: false } as Response);
              }

              return fetch(`${apiBaseUrl}/ploug-members/${memberId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
              });
            })
          );

          const deleteFailed = deleteResponses.find((response) => !response.ok);
          if (deleteFailed) {
            setSubmitError(`Gagal menghapus petugas (${deleteFailed.status})`);
            return;
          }
        }

        if (profilesToAdd.length > 0) {
          const memberPayloads = profilesToAdd.map((profileId) => ({
            ploug_id: selectedPlougId,
            profile_id: profileId,
            is_leader: profileId === formData.ploug_leader_id ? 1 : 0,
          }));

          const addResponses = await Promise.all(
            memberPayloads.map((payload) =>
              fetch(`${apiBaseUrl}/ploug-members`, {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
              })
            )
          );

          const addFailed = addResponses.find((response) => !response.ok);
          if (addFailed) {
            setSubmitError(`Gagal menambahkan petugas baru (${addFailed.status})`);
            return;
          }
        }

        const existingProfileIds = oldProfileIds.filter((id) => selectedMemberIds.includes(id));
        if (existingProfileIds.length > 0) {
          await fetchPlougMembers(selectedPlougId);
          const memberMap = new Map(plougMembers.map((m) => [m.profile_id, m.id]));

          const updateResponses = await Promise.all(
            existingProfileIds.map((profileId) => {
              const memberId = memberMap.get(profileId);
              if (!memberId) {
                return Promise.resolve({ ok: false } as Response);
              }

              return fetch(`${apiBaseUrl}/ploug-members/${memberId}`, {
                method: "PUT",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  is_leader: profileId === formData.ploug_leader_id ? 1 : 0,
                }),
              });
            })
          );

          const updateFailed = updateResponses.find((response) => !response.ok);
          if (updateFailed) {
            setSubmitError(`Gagal update leader (${updateFailed.status})`);
            return;
          }
        }

        setSubmitSuccess("Ploug berhasil diupdate.");
      }

      if (selectedPeriodId) {
        await fetchPloug(Number(selectedPeriodId));
      }
      closeModal();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/grup" className="inline-flex items-center gap-2 text-sm text-gray-600 transition hover:text-gray-900">
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Link>
        </div>

        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Ploug</h1>
            <p className="mt-2 text-sm text-gray-600">Daftar ploug sebagai sub-divisi regu dalam sistem.</p>
          </div>
          <button
            onClick={openCreateModal}
            className="rounded-lg bg-[#a21928] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#8d1421]"
          >
            + Tambah Ploug
          </button>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <label className="block text-sm font-medium text-gray-700">Periode</label>
          <select
            value={selectedPeriodId}
            onChange={(event) => setSelectedPeriodId(event.target.value ? Number(event.target.value) : "")}
            className="mt-2 h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none transition focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20 md:w-80"
          >
            <option value="">Pilih periode</option>
            {periods.map((period) => (
              <option key={period.id} value={period.id}>
                {period.year}-{String(period.month).padStart(2, "0")} {period.description}
              </option>
            ))}
          </select>
        </div>

        {submitSuccess && <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">{submitSuccess}</div>}

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          {loading && <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700">Memuat data ploug...</div>}

          {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Error: {error}</div>}

          {!loading && !error && !selectedPeriodId && (
            <div className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">Pilih periode untuk melihat ploug.</div>
          )}

          {!loading && !error && selectedPeriodId && ploug.length === 0 && (
            <div className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">Tidak ada data ploug ditemukan.</div>
          )}

          {!loading && !error && groupedPloug.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Deskripsi</th>
                    <th className="px-4 py-2 text-left font-semibold">Petugas</th>
                    <th className="px-4 py-2 text-left font-semibold">Ketua Ploug</th>
                    <th className="px-4 py-2 text-left font-semibold">Periode</th>
                    <th className="px-4 py-2 text-left font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedPloug.map((item, idx) => {
                    const memberCount = item.itemIds.reduce(
                      (total, id) => total + (plougMemberCounts[id] ?? 0),
                      0
                    );
                    const periodLabel = periods.find((p) => p.id === item.period_id)
                      ? `${periods.find((p) => p.id === item.period_id)?.year}-${String(periods.find((p) => p.id === item.period_id)?.month).padStart(2, "0")}`
                      : "Periode tidak ditemukan";
                    const profileLabel = profiles.find((p) => p.id === item.profile_id)?.full_name ?? "Petugas tidak ditemukan";
                    const leaderLabel = profiles.find((p) => p.id === item.ploug_leader_id)?.full_name ?? "Ketua tidak ditemukan";
                    return (
                      <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        <td className="border-t border-gray-200 px-4 py-2 text-gray-600">{item.desc || "-"}</td>
                        <td className="border-t border-gray-200 px-4 py-2">
                          <span className="inline-flex items-center rounded-full bg-[#a21928]/10 px-3 py-1 text-xs font-semibold text-[#a21928]">
                            {memberCount} petugas
                          </span>
                        </td>
                        <td className="border-t border-gray-200 px-4 py-2 font-medium">{leaderLabel}</td>
                        <td className="border-t border-gray-200 px-4 py-2">{periodLabel}</td>
                        <td className="border-t border-gray-200 px-4 py-2">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="rounded bg-[#a21928] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#8d1421]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePlougGroup(item)}
                              className="rounded border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-70"
                              disabled={isSubmitting}
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="bg-gray-50 px-4 py-2 text-sm text-gray-600">Total: {groupedPloug.length} ploug</div>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-xl font-bold text-gray-900">
              {modalMode === "create" ? "Tambah Ploug Baru" : "Edit Ploug"}
            </h2>

            {submitError && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{submitError}</div>}

            <div className="grid gap-4">
              <div className="relative block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Regu *</span>
                <button
                  type="button"
                  onClick={() => setIsGroupDropdownOpen((current) => !current)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{selectedGroupLabel}</span>
                  <span className={isGroupDropdownOpen ? "rotate-180 transition-transform duration-200" : "transition-transform duration-200"}>▾</span>
                </button>

                {isGroupDropdownOpen && (
                  <div className="absolute z-20 mt-2 w-full rounded-lg border border-gray-200 bg-white shadow-lg">
                    <div className="max-h-48 overflow-y-auto py-1">
                      {filteredReguOptions.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setFormData((current) => ({ ...current, group_id: option.id, ploug_leader_id: 0, period_id: option.period_id }));
                            setSelectedProfileIds([]);
                            setIsGroupDropdownOpen(false);
                          }}
                          className={formData.group_id === option.id ? "w-full bg-[#a21928]/10 px-3 py-2 text-left text-sm text-[#a21928] transition hover:bg-gray-100" : "w-full px-3 py-2 text-left text-sm text-gray-700 transition hover:bg-gray-100"}
                        >
                          {(option.desc || `Regu ${option.id}`) + ` - ${formatPeriodLabel(option.period_id)}`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {formData.group_id !== 0 && (
                <>
                  <div className="relative block">
                    <span className="mb-1 block text-sm font-medium text-gray-700">Petugas * (boleh lebih dari 1)</span>
                    <button
                      type="button"
                      onClick={() => setIsProfileDropdownOpen((current) => !current)}
                      className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                    >
                      <span>{selectedProfileLabels.length > 0 ? selectedProfileLabels.join(", ") : "Pilih petugas"}</span>
                      <span className={isProfileDropdownOpen ? "rotate-180 transition-transform duration-200" : "transition-transform duration-200"}>▾</span>
                    </button>

                    {isProfileDropdownOpen && (
                      <div className="absolute z-20 mt-2 w-full rounded-lg border border-gray-200 bg-white shadow-lg">
                        <div className="max-h-48 overflow-y-auto py-1">
                          {availableGroupProfiles.map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() => handleToggleProfile(option.id)}
                              className={selectedProfileIds.includes(option.id) ? "w-full bg-[#a21928]/10 px-3 py-2 text-left text-sm text-[#a21928] transition hover:bg-gray-100" : "w-full px-3 py-2 text-left text-sm text-gray-700 transition hover:bg-gray-100"}
                            >
                              {option.full_name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="relative block">
                    <span className="mb-1 block text-sm font-medium text-gray-700">Ketua Ploug *</span>
                    <button
                      type="button"
                      onClick={() => setIsLeaderDropdownOpen((current) => !current)}
                      className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                    >
                      <span>{selectedLeaderLabel}</span>
                      <span className={isLeaderDropdownOpen ? "rotate-180 transition-transform duration-200" : "transition-transform duration-200"}>▾</span>
                    </button>

                    {isLeaderDropdownOpen && (
                      <div className="absolute z-20 mt-2 w-full rounded-lg border border-gray-200 bg-white shadow-lg">
                        <div className="max-h-48 overflow-y-auto py-1">
                          {profiles
                            .filter((profile) => groupMemberIds.includes(profile.id))
                            .filter((profile) => {
                              if (profile.id === formData.ploug_leader_id) {
                                return true;
                              }

                              const assignedElsewhere = assignedMemberProfileIds.has(profile.id) || assignedLeaderProfileIds.has(profile.id);
                              return !assignedElsewhere && !selectedProfileIds.includes(profile.id);
                            })
                            .map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() => handleToggleLeader(option.id)}
                              className={formData.ploug_leader_id === option.id ? "w-full bg-[#a21928]/10 px-3 py-2 text-left text-sm text-[#a21928] transition hover:bg-gray-100" : "w-full px-3 py-2 text-left text-sm text-gray-700 transition hover:bg-gray-100"}
                            >
                              {option.full_name}
                            </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-gray-700">Nomor Ploug *</span>
                    <input
                      type="number"
                      min={1}
                      value={formData.ploug_number}
                      onChange={(event) =>
                        setFormData((current) => ({
                          ...current,
                          ploug_number: event.target.value ? Number(event.target.value) : 1,
                        }))
                      }
                      className="h-11 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-gray-700">Deskripsi</span>
                    <textarea
                      value={formData.desc}
                      onChange={(event) => setFormData((current) => ({ ...current, desc: event.target.value }))}
                      placeholder="Deskripsi ploug (opsional)"
                      rows={3}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                    />
                  </label>
                </>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={closeModal} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50">
                Batal
              </button>
              <button
                type="button"
                onClick={handleSubmitPloug}
                disabled={isSubmitting}
                className="rounded-lg bg-[#a21928] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? "Menyimpan..." : modalMode === "create" ? "Simpan Ploug" : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
