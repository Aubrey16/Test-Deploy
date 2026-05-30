export type ReportPhotoItem = {
  id?: number | null;
  filename?: string | null;
  url?: string | null;
  file_url?: string | null;
  photo_name?: string | null;
};

export type TaskSummary = {
  id?: number | null;
  description?: string | null;
  route?: string | null;
};

export type GroupSummary = {
  id?: number | null;
  desc?: string | null;
  leader_id?: number | null;
  group_order?: number | null;
};

export type PlougSummary = {
  id?: number | null;
  ploug_number?: number | null;
  desc?: string | null;
  ploug_leader_id?: number | null;
  members?: unknown[];
};

export type PeriodSummary = {
  id?: number | null;
  year?: number | null;
  month?: number | null;
  description?: string | null;
};

export type ShiftTimeslotSummary = {
  id?: number | null;
  start_time?: string | null;
  end_time?: string | null;
};

export type TaskAssignmentDetail = {
  id?: number | null;
  task_id?: number | null;
  group_id?: number | null;
  ploug_id?: number | null;
  period_id?: number | null;
  assigned_date?: string | null;
  shift_timeslot_id?: number | null;
  task?: TaskSummary | null;
  group?: GroupSummary | null;
  ploug?: PlougSummary | null;
  period?: PeriodSummary | null;
  shift_timeslot?: ShiftTimeslotSummary | null;
};

export type ReportWithDetailsItem = {
  id: number;
  ploug_id?: number | null;
  task_assign_id?: number | null;
  period_id?: number | null;
  time?: string | null;
  incident?: string | null;
  description?: string | null;
  actions?: string | null;
  explanation?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  photos?: ReportPhotoItem[];
  task_assignment?: TaskAssignmentDetail | null;
};

export type ReportListResponse = {
  data: ReportWithDetailsItem[];
  totaldata: number;
  totalpages: number;
  page: number;
  limit: number;
};

export const formatPeriodLabel = (period?: PeriodSummary | null, periodId?: number | null) => {
  if (!period) {
    return periodId ? `Periode ${periodId}` : "-";
  }

  const year = period.year ?? "-";
  const month = period.month != null ? String(period.month).padStart(2, "0") : "-";
  const description = period.description?.trim();

  return description ? `${year}-${month} ${description}` : `${year}-${month}`;
};

export const formatGroupLabel = (group?: GroupSummary | null, groupId?: number | null) => {
  if (!group) {
    return groupId ? `Regu ${groupId}` : "-";
  }

  return group.desc?.trim() || (groupId ? `Regu ${groupId}` : "-");
};

export const formatPlougLabel = (ploug?: PlougSummary | null, plougId?: number | null) => {
  if (!ploug) {
    return plougId ? `Ploug ${plougId}` : "-";
  }

  const desc = ploug.desc?.trim();
  return desc || (plougId ? `Ploug ${plougId}` : "-");
};

export const formatShiftLabel = (shift?: ShiftTimeslotSummary | null, shiftId?: number | null) => {
  if (!shift) {
    return shiftId ? `Shift ${shiftId}` : "-";
  }

  const start = shift.start_time?.trim();
  const end = shift.end_time?.trim();
  if (start && end) {
    return `${start.slice(0, 5)} - ${end.slice(0, 5)}`;
  }

  return shiftId ? `Shift ${shiftId}` : "-";
};

export const formatDateTime = (value?: string | null) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const resolvePhotoUrl = (photo: ReportPhotoItem) => {
  return photo.file_url?.trim() || photo.url?.trim() || photo.filename?.trim() || photo.photo_name?.trim() || "";
};
