"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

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

type PeriodOption = {
  id: number;
  year: number;
  month: number;
  description: string;
  is_active: boolean;
  created_at: string;
};

type GroupItem = {
  id: number;
  profile_id: number;
  period_id: number;
  leader_id: number;
  desc: string;
  group_order: number;
  created_at: string;
  updated_at: string;
};

type GroupMemberItem = {
  id: number;
  group_id: number;
  profile_id: number;
  is_leader: number;
  created_at: string;
};

export default function ReguPage() {
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [groupMembers, setGroupMembers] = useState<GroupMemberItem[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isLeaderDropdownOpen, setIsLeaderDropdownOpen] = useState(false);
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);
  const [selectedProfileIds, setSelectedProfileIds] = useState<number[]>([]);
  const [formData, setFormData] = useState({
    period_id: 0,
    leader_id: 0,
    desc: "",
  });

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
  const [editGroupMembers, setEditGroupMembers] = useState<Map<number, number>>(new Map());
  const [isEditLoading, setIsEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState({
    period_id: 0,
    leader_id: 0,
    desc: "",
  });
  const [editSelectedProfileIds, setEditSelectedProfileIds] = useState<number[]>([]);
  const [isEditLeaderDropdownOpen, setIsEditLeaderDropdownOpen] = useState(false);
  const [isEditPeriodDropdownOpen, setIsEditPeriodDropdownOpen] = useState(false);
  const [isEditProfileDropdownOpen, setIsEditProfileDropdownOpen] = useState(false);

  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");
  const token = useMemo(() => localStorage.getItem("gilar_access_token"), []);

  const fetchGroups = async () => {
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

      const response = await fetch(`${apiBaseUrl}/groups`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        setError(`Failed to fetch groups: ${response.status}`);
        return;
      }

      const data = (await response.json()) as GroupItem[];
      setGroups(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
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

  const fetchProfiles = async () => {
    if (!apiBaseUrl || !token) return;

    try {
      const response = await fetch(`${apiBaseUrl}/profiles?page=1&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) return;

      const data = (await response.json()) as ProfileListResponse;
      const options = (data.data ?? []).filter((profile) => profile.role_id !== null);
      setProfiles(options);

      setFormData((current) => {
        if (current.leader_id !== 0) return current;
        const firstAvailableLeader = options.find((profile) => !selectedProfileIds.includes(profile.id));
        return {
          ...current,
          leader_id: firstAvailableLeader?.id ?? 0,
        };
      });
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

      setFormData((current) => {
        if (current.period_id !== 0) return current;
        const year2026Periods = (Array.isArray(data) ? data : []).filter((p) => p.year === 2026);
        const defaultPeriod = year2026Periods.find((p) => p.is_active) || year2026Periods[0];
        return {
          ...current,
          period_id: defaultPeriod?.id || 0,
        };
      });
    } catch (err) {
      console.error("Error fetching periods:", err);
    }
  };

  useEffect(() => {
    fetchGroups();
    fetchGroupMembers();
  }, [apiBaseUrl, token]);

  useEffect(() => {
    fetchProfiles();
    fetchPeriods();
  }, [apiBaseUrl, token]);

  const groupedGroups = useMemo(() => {
    const grouped = new Map<string, { item: GroupItem; count: number }>();
    groups.forEach((item) => {
      const key = `${item.leader_id}-${item.period_id}`;
      if (grouped.has(key)) {
        const existing = grouped.get(key)!;
        existing.count += 1;
      } else {
        grouped.set(key, { item, count: 1 });
      }
    });
    return Array.from(grouped.values()).map((g) => ({ ...g.item, petugas_count: g.count }));
  }, [groups]);

  const getMemberCount = (groupId: number) => {
    return groupMembers.filter((m) => m.group_id === groupId).length;
  };

  const assignedProfileIds = useMemo(() => {
    return new Set([
      ...groupMembers.map((m) => m.profile_id),
      ...groups.map((group) => group.profile_id),
      ...groups.map((group) => group.leader_id),
    ]);
  }, [groupMembers, groups]);

  const assignedLeaderIds = useMemo(() => {
    return new Set([
      ...groupMembers.filter((m) => m.is_leader === 1).map((m) => m.profile_id),
      ...groups.map((group) => group.leader_id),
    ]);
  }, [groupMembers, groups]);

  const validProfiles = profiles.filter((profile) => [2, 3].includes(profile.role_id ?? 0));

  const profileOptions = validProfiles.filter(
    (profile) =>
      profile.id !== formData.leader_id &&
      !assignedProfileIds.has(profile.id) &&
      !assignedLeaderIds.has(profile.id)
  );

  const leaderOptions = validProfiles.filter(
    (profile) =>
      !selectedProfileIds.includes(profile.id) &&
      !assignedProfileIds.has(profile.id) &&
      !assignedLeaderIds.has(profile.id)
  );

  const editAssignedMemberIds = useMemo(() => {
    return new Set([editFormData.leader_id, ...editSelectedProfileIds].filter(Boolean));
  }, [editFormData.leader_id, editSelectedProfileIds]);

  const editProfileOptions = validProfiles.filter((profile) => {
    if (editAssignedMemberIds.has(profile.id)) {
      return true;
    }

    return !assignedProfileIds.has(profile.id) && !assignedLeaderIds.has(profile.id);
  });

  const editLeaderOptions = validProfiles.filter((profile) => {
    if (editFormData.leader_id === profile.id) {
      return true;
    }

    if (editSelectedProfileIds.includes(profile.id)) {
      return false;
    }

    return !assignedProfileIds.has(profile.id) && !assignedLeaderIds.has(profile.id);
  });

  const periodsYear2026 = useMemo(() => periods.filter((p) => p.year === 2026), [periods]);

  const selectedProfileLabels = selectedProfileIds
    .map((profileId) => profiles.find((profile) => profile.id === profileId)?.full_name)
    .filter(Boolean) as string[];

  const selectedLeaderLabel = profiles.find((profile) => profile.id === formData.leader_id)?.full_name ?? "Pilih leader";
  const selectedPeriodLabel = periods.find((period) => period.id === formData.period_id)
    ? `${periods.find((period) => period.id === formData.period_id)?.year}-${String(periods.find((period) => period.id === formData.period_id)?.month).padStart(2, "0")} ${periods.find((period) => period.id === formData.period_id)?.description}`
    : "Pilih periode";

  const handleToggleProfile = (profileId: number) => {
    setSelectedProfileIds((current) => {
      if (current.includes(profileId)) {
        return current.filter((id) => id !== profileId);
      }
      return [...current, profileId];
    });

    if (formData.leader_id === profileId) {
      setFormData((current) => ({ ...current, leader_id: 0 }));
    }
  };

  const handleToggleLeader = (leaderId: number) => {
    setFormData((current) => ({ ...current, leader_id: leaderId }));
    setSelectedProfileIds((current) => current.filter((id) => id !== leaderId));
  };

  const handleCreateRegu = async () => {
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!apiBaseUrl || !token) {
      setSubmitError("Not configured or authenticated");
      return;
    }

    if (selectedProfileIds.length === 0) {
      setSubmitError("Minimal satu petugas wajib dipilih.");
      return;
    }

    if (formData.leader_id === 0) {
      setSubmitError("Leader wajib dipilih.");
      return;
    }

    if (formData.period_id === 0) {
      setSubmitError("Periode wajib dipilih.");
      return;
    }

    try {
      setIsSubmitting(true);

      const createGroupPayload = {
        profile_id: selectedProfileIds[0],
        period_id: formData.period_id,
        desc: formData.desc.trim(),
        leader_id: formData.leader_id,
      };

      const groupResponse = await fetch(`${apiBaseUrl}/groups`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(createGroupPayload),
      });

      if (!groupResponse.ok) {
        const errorBody = await groupResponse.json().catch(() => null);
        const message = errorBody?.detail ?? errorBody?.message ?? `Gagal membuat regu (${groupResponse.status})`;
        setSubmitError(Array.isArray(message) ? message[0]?.msg ?? "Gagal membuat regu." : String(message));
        return;
      }

      const createdGroup = await groupResponse.json();
      const groupId = createdGroup.id;

      const memberPayloads = selectedProfileIds.map((profileId, index) => ({
        group_id: groupId,
        profile_id: profileId,
        is_leader: profileId === formData.leader_id ? 1 : 0,
      }));

      const memberResults = await Promise.all(
        memberPayloads.map((payload) =>
          fetch(`${apiBaseUrl}/group-members`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          })
        )
      );

      const memberFailed = memberResults.find((r) => !r.ok);
      if (memberFailed) {
        await fetch(`${apiBaseUrl}/groups/${groupId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        setSubmitError("Gagal menambahkan member. Regu gagal dibuat.");
        return;
      }

      setSubmitSuccess(`Regu berhasil ditambahkan untuk ${selectedProfileIds.length} petugas.`);
      setIsModalOpen(false);
      setSelectedProfileIds([]);
      const year2026Periods = periods.filter((p) => p.year === 2026);
      setFormData({
        period_id: year2026Periods.find((p) => p.is_active)?.id ?? year2026Periods[0]?.id ?? 0,
        leader_id: 0,
        desc: "",
      });
      await fetchGroups();
      await fetchGroupMembers();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditClick = async (groupId: number) => {
    const groupToEdit = groups.find((g) => g.id === groupId);
    if (!groupToEdit) return;

    const membersForGroup = groupMembers.filter((m) => m.group_id === groupId);
    const profileIds = membersForGroup.map((m) => m.profile_id);
    const profileMap = new Map<number, number>();
    membersForGroup.forEach((m) => profileMap.set(m.profile_id, m.id));

    setEditingGroupId(groupId);
    setEditFormData({
      period_id: groupToEdit.period_id,
      leader_id: groupToEdit.leader_id,
      desc: groupToEdit.desc,
    });
    setEditSelectedProfileIds(profileIds);
    setEditGroupMembers(profileMap);
    setEditError(null);
    setIsEditModalOpen(true);
  };

  const handleUpdateRegu = async () => {
    setEditError(null);

    if (!apiBaseUrl || !token || editingGroupId === null) {
      setEditError("Not configured or authenticated");
      return;
    }

    if (editSelectedProfileIds.length === 0) {
      setEditError("Minimal satu petugas wajib dipilih.");
      return;
    }

    if (editFormData.leader_id === 0) {
      setEditError("Leader wajib dipilih.");
      return;
    }

    if (editFormData.period_id === 0) {
      setEditError("Periode wajib dipilih.");
      return;
    }

    try {
      setIsSubmitting(true);

      const groupResponse = await fetch(`${apiBaseUrl}/groups/${editingGroupId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          profile_id: editSelectedProfileIds[0],
          period_id: editFormData.period_id,
          desc: editFormData.desc.trim(),
          leader_id: editFormData.leader_id,
        }),
      });

      if (!groupResponse.ok) {
        const errorBody = await groupResponse.json().catch(() => null);
        const message = errorBody?.detail ?? errorBody?.message ?? `Gagal update regu (${groupResponse.status})`;
        setEditError(Array.isArray(message) ? message[0]?.msg ?? "Gagal update regu." : String(message));
        return;
      }

      const oldMemberIds = Array.from(editGroupMembers.values());
      const oldProfileIds = Array.from(editGroupMembers.keys());
      const profilesToAdd = editSelectedProfileIds.filter((id) => !oldProfileIds.includes(id));
      const profilesToRemove = oldProfileIds.filter((id) => !editSelectedProfileIds.includes(id));

      for (const profileId of profilesToRemove) {
        const memberId = editGroupMembers.get(profileId);
        if (memberId) {
          await fetch(`${apiBaseUrl}/group-members/${memberId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      }

      for (const profileId of profilesToAdd) {
        await fetch(`${apiBaseUrl}/group-members`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            group_id: editingGroupId,
            profile_id: profileId,
            is_leader: profileId === editFormData.leader_id ? 1 : 0,
          }),
        });
      }

      for (const profileId of editSelectedProfileIds) {
        const memberId = editGroupMembers.get(profileId);
        if (memberId) {
          await fetch(`${apiBaseUrl}/group-members/${memberId}`, {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              is_leader: profileId === editFormData.leader_id ? 1 : 0,
            }),
          });
        }
      }

      setSubmitSuccess("Regu berhasil diupdate.");
      setIsEditModalOpen(false);
      await fetchGroups();
      await fetchGroupMembers();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Unknown error");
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
            <h1 className="text-3xl font-bold text-gray-900">Regu</h1>
            <p className="mt-2 text-sm text-gray-600">Daftar regu yang terdaftar dalam sistem.</p>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="rounded-lg bg-[#a21928] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#8d1421]"
          >
            + Tambah Regu
          </button>
        </div>

        {submitSuccess && <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">{submitSuccess}</div>}

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          {loading && <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700">Memuat data regu...</div>}

          {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Error: {error}</div>}

          {!loading && !error && groups.length === 0 && (
            <div className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-700">Tidak ada data regu ditemukan.</div>
          )}

          {!loading && !error && groups.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Deskripsi</th>
                    <th className="px-4 py-2 text-left font-semibold">Periode</th>
                    <th className="px-4 py-2 text-left font-semibold">Danru</th>
                    <th className="px-4 py-2 text-left font-semibold">Petugas</th>
                    <th className="px-4 py-2 text-left font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedGroups.map((item, idx) => {
                    const periodLabel = periods.find((p) => p.id === item.period_id)
                      ? `${periods.find((p) => p.id === item.period_id)?.year}-${String(periods.find((p) => p.id === item.period_id)?.month).padStart(2, "0")}`
                      : "Periode tidak ditemukan";
                    const leaderLabel = profiles.find((p) => p.id === item.leader_id)?.full_name ?? "Ketua tidak ditemukan";
                    return (
                      <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        <td className="border-t border-gray-200 px-4 py-2 text-gray-600">{item.desc || "-"}</td>
                        <td className="border-t border-gray-200 px-4 py-2">{periodLabel}</td>
                        <td className="border-t border-gray-200 px-4 py-2 font-medium">{leaderLabel}</td>
                        <td className="border-t border-gray-200 px-4 py-2">
                          <span className="inline-flex items-center rounded-full bg-[#a21928]/10 px-3 py-1 text-xs font-semibold text-[#a21928]">
                            {getMemberCount(item.id)} petugas
                          </span>
                        </td>
                        <td className="border-t border-gray-200 px-4 py-2">
                          <button
                            onClick={() => handleEditClick(item.id)}
                            className="rounded bg-[#a21928] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#8d1421]"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="bg-gray-50 px-4 py-2 text-sm text-gray-600">Total: {groupedGroups.length} regu</div>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-xl font-bold text-gray-900">Tambah Regu Baru</h2>

            {submitError && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{submitError}</div>}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="relative block md:col-span-2">
                <span className="mb-1 block text-sm font-medium text-gray-700">Petugas *</span>
                <button
                  type="button"
                  onClick={() => setIsProfileDropdownOpen((current) => !current)}
                  className="flex min-h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 py-2 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{selectedProfileLabels.length > 0 ? `${selectedProfileLabels.length} petugas dipilih` : "Pilih petugas"}</span>
                  <span className={`transition-transform duration-200 ${isProfileDropdownOpen ? "rotate-180" : ""}`}>▾</span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${isProfileDropdownOpen ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
                >
                  <div className="max-h-56 overflow-y-auto py-1">
                    {profileOptions.map((option) => {
                      const checked = selectedProfileIds.includes(option.id);
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => handleToggleProfile(option.id)}
                          className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${checked ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"}`}
                        >
                          <span>{option.full_name}</span>
                          <span>{checked ? "✓" : ""}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedProfileLabels.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedProfileLabels.map((label) => (
                      <span key={label} className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">{label}</span>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Danru *</span>
                <button
                  type="button"
                  onClick={() => setIsLeaderDropdownOpen((current) => !current)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{selectedLeaderLabel}</span>
                  <span className={`transition-transform duration-200 ${isLeaderDropdownOpen ? "rotate-180" : ""}`}>▾</span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${isLeaderDropdownOpen ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
                >
                  <div className="max-h-56 overflow-y-auto py-1">
                    {leaderOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          handleToggleLeader(option.id);
                          setIsLeaderDropdownOpen(false);
                        }}
                        className={`flex w-full items-center px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${formData.leader_id === option.id ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"}`}
                      >
                        {option.full_name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Periode *</span>
                <button
                  type="button"
                  onClick={() => setIsPeriodDropdownOpen((current) => !current)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{selectedPeriodLabel}</span>
                  <span className={`transition-transform duration-200 ${isPeriodDropdownOpen ? "rotate-180" : ""}`}>▾</span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${isPeriodDropdownOpen ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
                >
                  <div className="max-h-56 overflow-y-auto py-1">
                    {periodsYear2026.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setFormData((current) => ({ ...current, period_id: option.id }));
                          setIsPeriodDropdownOpen(false);
                        }}
                        className={`flex w-full items-center px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${formData.period_id === option.id ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"}`}
                      >
                        {option.year}-{String(option.month).padStart(2, "0")} {option.description}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="block md:col-span-2">
                <span className="mb-1 block text-sm font-medium text-gray-700">Deskripsi</span>
                <textarea
                  value={formData.desc}
                  onChange={(event) => setFormData((current) => ({ ...current, desc: event.target.value }))}
                  placeholder="Deskripsi regu (opsional)"
                  rows={3}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50">Batal</button>
              <button type="button" onClick={handleCreateRegu} disabled={isSubmitting} className="rounded-lg bg-[#a21928] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-70">{isSubmitting ? "Menyimpan..." : "Simpan Regu"}</button>
            </div>
          </div>
        </div>
      )}

      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-xl font-bold text-gray-900">Edit Regu</h2>

            {editError && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{editError}</div>}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="relative block md:col-span-2">
                <span className="mb-1 block text-sm font-medium text-gray-700">Petugas *</span>
                <button
                  type="button"
                  onClick={() => setIsEditProfileDropdownOpen((current) => !current)}
                  className="flex min-h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 py-2 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{editSelectedProfileIds.length > 0 ? `${editSelectedProfileIds.length} petugas dipilih` : "Pilih petugas"}</span>
                  <span className={`transition-transform duration-200 ${isEditProfileDropdownOpen ? "rotate-180" : ""}`}>▾</span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${isEditProfileDropdownOpen ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
                >
                  <div className="max-h-56 overflow-y-auto py-1">
                    {editProfileOptions.map((option) => {
                      const checked = editSelectedProfileIds.includes(option.id);
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setEditSelectedProfileIds((current) => {
                              if (current.includes(option.id)) {
                                return current.filter((id) => id !== option.id);
                              }
                              return [...current, option.id];
                            });
                          }}
                          className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${checked ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"}`}
                        >
                          <span>{option.full_name}</span>
                          <span>{checked ? "✓" : ""}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {editSelectedProfileIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {editSelectedProfileIds.map((id) => {
                      const profile = profiles.find((p) => p.id === id);
                      return (
                        <span key={id} className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
                          {profile?.full_name}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="relative block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Danru *</span>
                <button
                  type="button"
                  onClick={() => setIsEditLeaderDropdownOpen((current) => !current)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>{profiles.find((p) => p.id === editFormData.leader_id)?.full_name ?? "Pilih leader"}</span>
                  <span className={`transition-transform duration-200 ${isEditLeaderDropdownOpen ? "rotate-180" : ""}`}>▾</span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${isEditLeaderDropdownOpen ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
                >
                  <div className="max-h-56 overflow-y-auto py-1">
                    {editLeaderOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setEditFormData((current) => ({ ...current, leader_id: option.id }));
                          setIsEditLeaderDropdownOpen(false);
                        }}
                        className={`flex w-full items-center px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${editFormData.leader_id === option.id ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"}`}
                      >
                        {option.full_name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Periode *</span>
                <button
                  type="button"
                  onClick={() => setIsEditPeriodDropdownOpen((current) => !current)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 text-left text-sm text-gray-900 outline-none transition hover:border-[#a21928] focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                >
                  <span>
                    {periods.find((p) => p.id === editFormData.period_id)
                      ? `${periods.find((p) => p.id === editFormData.period_id)?.year}-${String(periods.find((p) => p.id === editFormData.period_id)?.month).padStart(2, "0")} ${periods.find((p) => p.id === editFormData.period_id)?.description}`
                      : "Pilih periode"}
                  </span>
                  <span className={`transition-transform duration-200 ${isEditPeriodDropdownOpen ? "rotate-180" : ""}`}>▾</span>
                </button>

                <div
                  className={`absolute z-20 mt-2 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 ease-out ${isEditPeriodDropdownOpen ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
                >
                  <div className="max-h-56 overflow-y-auto py-1">
                    {periodsYear2026.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setEditFormData((current) => ({ ...current, period_id: option.id }));
                          setIsEditPeriodDropdownOpen(false);
                        }}
                        className={`flex w-full items-center px-3 py-2 text-left text-sm transition hover:bg-gray-100 ${editFormData.period_id === option.id ? "bg-[#a21928]/10 text-[#a21928]" : "text-gray-700"}`}
                      >
                        {option.year}-{String(option.month).padStart(2, "0")} {option.description}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Deskripsi</span>
                <textarea
                  value={editFormData.desc}
                  onChange={(event) => setEditFormData((current) => ({ ...current, desc: event.target.value }))}
                  placeholder="Deskripsi regu (opsional)"
                  rows={3}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
                />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setIsEditModalOpen(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50">Batal</button>
              <button type="button" onClick={handleUpdateRegu} disabled={isSubmitting} className="rounded-lg bg-[#a21928] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-70">{isSubmitting ? "Menyimpan..." : "Update Regu"}</button>
            </div>
          </div>
        </div>
)}
</div>
);
}
