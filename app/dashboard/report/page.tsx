"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Download, Loader2, RefreshCw } from "lucide-react";
import jsPDF from "jspdf";
import {
  ReportListResponse,
  ReportWithDetailsItem,
  formatDateTime,
  formatGroupLabel,
  formatPeriodLabel,
  formatPlougLabel,
  formatShiftLabel,
} from "./report-types";

type PeriodOption = {
  id: number;
  year: number;
  month: number;
  description?: string | null;
  is_active?: boolean;
  created_at?: string;
};

export default function ReportPage() {
  const apiBaseUrl = useMemo(() => (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, ""), []);

  const [reports, setReports] = useState<ReportWithDetailsItem[]>([]);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedPeriodId, setSelectedPeriodId] = useState("");
  const [totalPages, setTotalPages] = useState(0);
  const [totalData, setTotalData] = useState(0);
  const [loading, setLoading] = useState(true);
  const [periodsLoading, setPeriodsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [periodsError, setPeriodsError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPdfDownloading, setIsPdfDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const getToken = () => localStorage.getItem("gilar_access_token");

  const fetchReportsPage = async (pageValue: number, limitValue: number, periodIdValue: string) => {
    if (!apiBaseUrl) {
      throw new Error("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
    }

    const token = getToken();
    if (!token) {
      throw new Error("Token login tidak ditemukan. Silakan login ulang.");
    }

    const params = new URLSearchParams();
    params.set("page", String(pageValue));
    params.set("limit", String(limitValue));

    if (periodIdValue.trim()) {
      params.set("period_id", periodIdValue.trim());
    }

    const response = await fetch(`${apiBaseUrl}/reports/with-details?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Gagal memuat report (${response.status}).`);
    }

    return (await response.json()) as ReportListResponse;
  };

  const fetchAllReportsForPdf = async (periodIdValue: string) => {
    const firstPage = await fetchReportsPage(1, 100, periodIdValue);
    const allReports = Array.isArray(firstPage.data) ? [...firstPage.data] : [];
    const pages = firstPage.totalpages ?? 0;

    for (let nextPage = 2; nextPage <= pages; nextPage += 1) {
      const pageResult = await fetchReportsPage(nextPage, 100, periodIdValue);
      if (Array.isArray(pageResult.data)) {
        allReports.push(...pageResult.data);
      }
    }

    return allReports;
  };

  const addWrappedText = (doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight = 14) => {
    const lines = doc.splitTextToSize(text || "-", maxWidth) as string[];
    doc.text(lines, x, y);
    return y + lines.length * lineHeight;
  };

  const downloadReportsPdf = async (reportsToPrint: ReportWithDetailsItem[], title: string, subtitle: string) => {
    const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 28;
    const tableWidth = pageWidth - margin * 2;
    const columns = [
      { label: "Regu", key: "regu", width: 78 },
      { label: "Ploug", key: "ploug", width: 78 },
      { label: "Jam", key: "time", width: 58 },
      { label: "Rute", key: "route", width: 96 },
      { label: "Kejadian", key: "incident", width: 166 },
      { label: "Tindakan", key: "actions", width: 166 },
      { label: "Keterangan", key: "explanation", width: 150 },
    ] as const;
    const totalColumnWidth = columns.reduce((sum, column) => sum + column.width, 0);
    const scale = totalColumnWidth > tableWidth ? tableWidth / totalColumnWidth : 1;
    const scaledColumns = columns.map((column) => ({ ...column, width: column.width * scale }));
    let cursorY = margin;
    const headerHeight = 24;
    const rowPadding = 6;
    const lineHeight = 12;

    const addPageHeader = () => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text(title, margin, cursorY);
      cursorY += 18;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(90);
      cursorY = addWrappedText(doc, subtitle, margin, cursorY + 2, tableWidth) + 6;
      doc.setTextColor(0);
    };

    const drawTableHeader = () => {
      if (cursorY > pageHeight - margin - headerHeight) {
        doc.addPage();
        cursorY = margin;
        addPageHeader();
      }

      let x = margin;
      doc.setDrawColor(210);
      doc.setFillColor(255, 255, 255);
      doc.setTextColor(0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);

      scaledColumns.forEach((column) => {
        doc.rect(x, cursorY, column.width, headerHeight, "S");
        doc.text(column.label, x + rowPadding, cursorY + 15);
        x += column.width;
      });

      cursorY += headerHeight;
    };

    const drawTableRow = (report: ReportWithDetailsItem) => {
      const taskAssignment = report.task_assignment;
      const rowValues = [
        formatGroupLabel(taskAssignment?.group ?? null, taskAssignment?.group_id ?? null),
        formatPlougLabel(taskAssignment?.ploug ?? null, report.ploug_id ?? taskAssignment?.ploug_id ?? null),
        report.time || "-",
        taskAssignment?.task?.route?.trim() || "-",
        report.incident || "-",
        report.actions || "-",
        report.explanation || "-",
      ];

      const wrappedCells = rowValues.map((value, index) =>
        doc.splitTextToSize(value, scaledColumns[index].width - rowPadding * 2) as string[],
      );
      const rowHeight = Math.max(...wrappedCells.map((lines) => lines.length)) * lineHeight + rowPadding * 2;

      if (cursorY + rowHeight > pageHeight - margin) {
        doc.addPage();
        cursorY = margin;
        addPageHeader();
        drawTableHeader();
      }

      let x = margin;
      doc.setDrawColor(210);
      doc.setFillColor(255, 255, 255);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);

      wrappedCells.forEach((lines, index) => {
        const column = scaledColumns[index];
        doc.rect(x, cursorY, column.width, rowHeight, "S");
        doc.text(lines, x + rowPadding, cursorY + rowPadding + 9);
        x += column.width;
      });

      cursorY += rowHeight;
    };

    addPageHeader();
    drawTableHeader();
    reportsToPrint.forEach((report) => drawTableRow(report));

    doc.save(`${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`);
  };

  const loadPeriods = async () => {
    if (!apiBaseUrl) {
      setPeriodsError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
      setPeriodsLoading(false);
      setIsRefreshing(false);
      return;
    }

    const token = localStorage.getItem("gilar_access_token");
    if (!token) {
      setPeriodsError("Token login tidak ditemukan. Silakan login ulang.");
      setPeriodsLoading(false);
      setIsRefreshing(false);
      return;
    }

    try {
      setPeriodsLoading(true);
      setPeriodsError(null);

      const response = await fetch(`${apiBaseUrl}/periods`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setPeriodsError("Sesi login tidak valid. Silakan login ulang.");
        } else {
          setPeriodsError(`Gagal memuat periode (${response.status}).`);
        }
        return;
      }

      const result = (await response.json()) as PeriodOption[] | { data?: PeriodOption[] };
      const data = Array.isArray(result) ? result : result?.data ?? [];
      setPeriods(Array.isArray(data) ? data : []);
    } catch {
      setPeriodsError("Tidak bisa terhubung ke server backend untuk memuat periode.");
    } finally {
      setPeriodsLoading(false);
      setIsRefreshing(false);
    }
  };

  const loadReports = async (nextPage = page, nextLimit = limit, nextPeriodId = selectedPeriodId) => {
    try {
      setLoading(true);
      setError(null);

      const result = await fetchReportsPage(nextPage, nextLimit, nextPeriodId);
      setReports(Array.isArray(result.data) ? result.data : []);
      setTotalPages(result.totalpages ?? 0);
      setTotalData(result.totaldata ?? 0);
      setPage(result.page ?? nextPage);
      setLimit(result.limit ?? nextLimit);
    } catch (fetchError) {
      const message = fetchError instanceof Error ? fetchError.message : "Tidak bisa terhubung ke server backend.";
      setError(message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void loadPeriods();
    void loadReports(1, limit, selectedPeriodId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApplyFilters = async () => {
    setPage(1);
    await loadReports(1, limit, selectedPeriodId);
  };

  const handleReset = async () => {
    setSelectedPeriodId("");
    setPage(1);
    await loadReports(1, limit, "");
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadPeriods();
    await loadReports(page, limit, selectedPeriodId);
  };

  const handleDownloadReportPdf = async () => {
    try {
      setIsPdfDownloading(true);
      setPdfError(null);

      const periodId = selectedPeriodId.trim();
      const reportsToPrint = await fetchAllReportsForPdf(periodId);
      const selectedPeriod = periodId ? periods.find((period) => String(period.id) === periodId) : null;
      const periodLabel = selectedPeriod
        ? `${selectedPeriod.year}-${String(selectedPeriod.month).padStart(2, "0")} ${selectedPeriod.description ?? ""}`.trim()
        : "Semua periode";
      const title = periodId ? `Laporan Periode ${periodLabel}` : "Laporan Semua Report";

      await downloadReportsPdf(reportsToPrint, title, `Filter: ${periodLabel} • Jumlah report: ${reportsToPrint.length}`);
    } catch (fetchError) {
      setPdfError(fetchError instanceof Error ? fetchError.message : "Gagal membuat PDF report.");
    } finally {
      setIsPdfDownloading(false);
    }
  };

  const hasFilters = Boolean(selectedPeriodId.trim());
  const paginationPages = (() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = new Set<number>([1, totalPages]);
    for (let offset = -1; offset <= 1; offset += 1) {
      const candidate = page + offset;
      if (candidate > 1 && candidate < totalPages) {
        pages.add(candidate);
      }
    }

    return Array.from(pages).sort((left, right) => left - right);
  })();

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#a21928]">Dashboard</p>
            <h1 className="mt-2 text-3xl font-bold text-gray-900">Report</h1>
            <p className="mt-2 text-sm text-gray-600">
              Card report dari endpoint <span className="font-medium">/reports/with-details</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadReportPdf}
              disabled={isPdfDownloading}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#a21928] px-5 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Download className={`h-4 w-4 ${isPdfDownloading ? "animate-bounce" : ""}`} />
              Download laporan
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-gray-300 px-5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <div className="rounded-full bg-[#a21928]/10 px-4 py-2 text-sm font-semibold text-[#a21928]">
              {totalData} report
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <label className="block w-full max-w-xl">
              <span className="mb-2 block text-sm font-medium text-gray-700">Filter Periode</span>
              <select
                value={selectedPeriodId}
                onChange={(event) => setSelectedPeriodId(event.target.value)}
                className="h-11 w-full rounded-xl border border-gray-300 bg-white px-4 text-sm text-gray-900 outline-none focus:border-[#a21928] focus:ring-2 focus:ring-[#a21928]/20"
              >
                <option value="">Semua periode</option>
                {periods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.year}-{String(period.month).padStart(2, "0")} {period.description ?? ""}
                  </option>
                ))}
              </select>
              {periodsLoading && <p className="mt-2 text-xs text-gray-500">Memuat data periode...</p>}
              {periodsError && !periodsLoading && <p className="mt-2 text-xs text-red-600">{periodsError}</p>}
            </label>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleApplyFilters}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#a21928] px-5 text-sm font-semibold text-white transition hover:bg-[#8d1421]"
              >
                Terapkan Filter
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={!hasFilters && page === 1}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-gray-300 px-5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {pdfError && <div className="rounded-3xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">{pdfError}</div>}

        {loading && (
          <div className="rounded-3xl bg-white p-8 text-sm text-gray-600 shadow-sm">
            <div className="flex items-center gap-3">
              <Loader2 className="h-4 w-4 animate-spin text-[#a21928]" />
              Memuat report...
            </div>
          </div>
        )}

        {error && !loading && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 shadow-sm">{error}</div>
        )}

        {!loading && !error && reports.length === 0 && (
          <div className="rounded-3xl bg-white p-8 text-sm text-gray-600 shadow-sm">
            Belum ada report ditemukan.
          </div>
        )}

        {!loading && !error && reports.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {reports.map((report) => {
              const taskAssignment = report.task_assignment;
              const plougLabel = formatPlougLabel(taskAssignment?.ploug ?? null, report.ploug_id ?? taskAssignment?.ploug_id ?? null);
              const groupLabel = formatGroupLabel(taskAssignment?.group ?? null, taskAssignment?.group_id ?? null);
              const periodLabel = formatPeriodLabel(taskAssignment?.period ?? null, report.period_id ?? taskAssignment?.period_id ?? null);
              const shiftLabel = formatShiftLabel(taskAssignment?.shift_timeslot ?? null, taskAssignment?.shift_timeslot_id ?? null);
              const photoCount = report.photos?.length ?? 0;

              return (
                <Link
                  key={report.id}
                  href={`/dashboard/report/${report.id}`}
                  className="group rounded-3xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">Report #{report.id}</p>
                      <h2 className="mt-2 text-lg font-bold text-gray-900 line-clamp-2">
                        {report.incident?.trim() || "Tanpa judul insiden"}
                      </h2>
                    </div>
                    <ArrowRight className="mt-1 h-5 w-5 text-gray-400 transition group-hover:translate-x-1 group-hover:text-[#a21928]" />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-[#a21928]/10 px-3 py-1 text-[#a21928]">{plougLabel}</span>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">{groupLabel}</span>
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-700">{periodLabel}</span>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{shiftLabel}</span>
                    {photoCount > 0 && (
                      <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">{photoCount} foto</span>
                    )}
                  </div>

                  <div className="mt-4 space-y-3 text-sm text-gray-700">
                    <p className="line-clamp-2">
                      <span className="font-semibold text-gray-900">Jam:</span> {report.time || "-"}
                    </p>
                    <p className="line-clamp-2">
                      <span className="font-semibold text-gray-900">Uraian:</span> {report.description || "-"}
                    </p>
                    <p className="line-clamp-2">
                      <span className="font-semibold text-gray-900">Tindakan:</span> {report.actions || "-"}
                    </p>
                    <p className="line-clamp-2">
                      <span className="font-semibold text-gray-900">Keterangan:</span> {report.explanation || "-"}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4 text-xs text-gray-500">
                    <span>{formatDateTime(report.created_at)}</span>
                    <span className="font-medium text-[#a21928]">Lihat detail</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {!loading && !error && totalPages > 1 && (
          <div className="flex flex-col items-center justify-between gap-4 rounded-3xl bg-white p-5 shadow-sm md:flex-row">
            <p className="text-sm text-gray-600">
              Halaman <span className="font-semibold text-gray-900">{page}</span> dari <span className="font-semibold text-gray-900">{totalPages}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {paginationPages.map((pageNumber, index) => {
                const previousPage = paginationPages[index - 1];
                const hasGap = typeof previousPage === "number" && pageNumber - previousPage > 1;

                return (
                  <div key={pageNumber} className="flex items-center gap-2">
                    {hasGap && <span className="px-1 text-sm font-semibold text-gray-400">...</span>}
                    <button
                      type="button"
                      onClick={() => {
                        setPage(pageNumber);
                        void loadReports(pageNumber, limit, selectedPeriodId);
                      }}
                      className={
                        pageNumber === page
                          ? "rounded-xl bg-[#a21928] px-4 py-2 text-sm font-semibold text-white transition"
                          : "rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                      }
                    >
                      {pageNumber}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
