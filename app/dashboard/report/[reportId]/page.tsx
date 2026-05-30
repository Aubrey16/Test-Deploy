"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, Download, Loader2, MapPin, UserCircle2 } from "lucide-react";
import { useParams } from "next/navigation";
import jsPDF from "jspdf";
import {
  ReportPhotoItem,
  ReportWithDetailsItem,
  formatDateTime,
  formatGroupLabel,
  formatPeriodLabel,
  formatPlougLabel,
  formatShiftLabel,
} from "../report-types";

export default function ReportDetailPage() {
  const apiBaseUrl = useMemo(() => (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, ""), []);
  const [report, setReport] = useState<ReportWithDetailsItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportId, setReportId] = useState<number | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Record<number, string>>({});
  const [isPdfDownloading, setIsPdfDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const params = useParams<{ reportId?: string }>();

  useEffect(() => {
    const parsed = Number(params.reportId);
    setReportId(Number.isFinite(parsed) ? parsed : null);
  }, [params.reportId]);

  useEffect(() => {
    const loadReport = async () => {
      if (!apiBaseUrl) {
        setError("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
        setLoading(false);
        return;
      }

      if (!reportId) {
        setError("Report ID tidak valid.");
        setLoading(false);
        return;
      }

      const token = localStorage.getItem("gilar_access_token");
      if (!token) {
        setError("Token login tidak ditemukan. Silakan login ulang.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const response = await fetch(`${apiBaseUrl}/reports/${reportId}/with-details`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            setError("Sesi login tidak valid. Silakan login ulang.");
          } else if (response.status === 404) {
            setError("Report tidak ditemukan.");
          } else {
            setError(`Gagal memuat detail report (${response.status}).`);
          }
          return;
        }

        const result = (await response.json()) as ReportWithDetailsItem;
        setReport(result);
      } catch {
        setError("Tidak bisa terhubung ke server backend.");
      } finally {
        setLoading(false);
      }
    };

    void loadReport();
  }, [apiBaseUrl, reportId]);

  useEffect(() => {
    const loadPhotos = async () => {
      if (!apiBaseUrl || !reportId || !report) {
        setPhotoUrls({});
        return;
      }

      const token = localStorage.getItem("gilar_access_token");
      if (!token) {
        setPhotoUrls({});
        return;
      }

      const uploads: Array<[number, string]> = [];

      for (const photo of report.photos ?? []) {
        const photoId = photo.id ?? null;
        if (!photoId) continue;

        try {
          const response = await fetch(`${apiBaseUrl}/reports/${reportId}/photos/${photoId}/file`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (!response.ok) continue;

          const blob = await response.blob();
          const objectUrl = URL.createObjectURL(blob);
          uploads.push([photoId, objectUrl]);
        } catch {
          continue;
        }
      }

      setPhotoUrls((current) => {
        Object.values(current).forEach((url) => URL.revokeObjectURL(url));
        return Object.fromEntries(uploads);
      });
    };

    void loadPhotos();

    return () => {
      Object.values(photoUrls).forEach((url) => URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBaseUrl, reportId, report]);

  const addWrappedText = (doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight = 14) => {
    const lines = doc.splitTextToSize(text || "-", maxWidth) as string[];
    doc.text(lines, x, y);
    return y + lines.length * lineHeight;
  };

  const handleDownloadPdf = async () => {
    if (!apiBaseUrl || !reportId || !report) return;

    const token = localStorage.getItem("gilar_access_token");
    if (!token) {
      setPdfError("Token login tidak ditemukan. Silakan login ulang.");
      return;
    }

    try {
      setIsPdfDownloading(true);
      setPdfError(null);

      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;
      let cursorY = margin;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text(`Report #${report.id}`, margin, cursorY);
      cursorY += 18;

      doc.setFontSize(14);
      doc.setFont("helvetica", "normal");
      cursorY = addWrappedText(doc, report.incident || "Detail Report", margin, cursorY + 8, contentWidth, 16) + 4;

      doc.setFontSize(10);
      doc.setTextColor(90);
      cursorY = addWrappedText(doc, `Dibuat pada: ${formatDateTime(report.created_at)}`, margin, cursorY, contentWidth) + 2;
      cursorY = addWrappedText(doc, `Periode: ${periodLabel}`, margin, cursorY, contentWidth) + 2;
      cursorY = addWrappedText(doc, `Ploug: ${plougLabel}`, margin, cursorY, contentWidth) + 2;
      cursorY = addWrappedText(doc, `Regu: ${groupLabel}`, margin, cursorY, contentWidth) + 2;
      cursorY = addWrappedText(doc, `Shift: ${shiftLabel}`, margin, cursorY, contentWidth) + 8;
      doc.setTextColor(0);

      const tableX = margin;
      const tableWidth = contentWidth;
      const rowPadding = 6;
      const columns = [
        { label: "Regu", width: 78 },
        { label: "Ploug", width: 78 },
        { label: "Jam", width: 58 },
        { label: "Rute", width: 96 },
        { label: "Kejadian", width: 166 },
        { label: "Tindakan", width: 166 },
        { label: "Keterangan", width: 150 },
      ];
      const totalColumnWidth = columns.reduce((sum, column) => sum + column.width, 0);
      const scale = totalColumnWidth > tableWidth ? tableWidth / totalColumnWidth : 1;
      const scaledColumns = columns.map((column) => ({ ...column, width: column.width * scale }));
      const headerHeight = 24;
      const lineHeight = 12;

      const ensureSpace = (neededHeight: number) => {
        if (cursorY + neededHeight > pageHeight - margin) {
          doc.addPage();
          cursorY = margin;
        }
      };

      const drawTableHeader = () => {
        ensureSpace(headerHeight);

        let x = tableX;
        doc.setFillColor(245, 245, 245);
        doc.setDrawColor(210);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);

        scaledColumns.forEach((column) => {
          doc.rect(x, cursorY, column.width, headerHeight, "FD");
          doc.text(column.label, x + rowPadding, cursorY + 15);
          x += column.width;
        });

        cursorY += headerHeight;
      };

      const rowValues = [
        formatGroupLabel(taskAssignment?.group ?? null, taskAssignment?.group_id ?? null),
        formatPlougLabel(taskAssignment?.ploug ?? null, report?.ploug_id ?? taskAssignment?.ploug_id ?? null),
        report.time || "-",
        taskAssignment?.task?.route?.trim() || "-",
        report.incident || "-",
        report.actions || "-",
        report.explanation || "-",
      ];

      drawTableHeader();

      const rowCells = rowValues.map((value, index) =>
        doc.splitTextToSize(value, scaledColumns[index].width - rowPadding * 2) as string[],
      );
      const rowHeight = Math.max(...rowCells.map((lines) => lines.length)) * lineHeight + rowPadding * 2;

      ensureSpace(rowHeight);

      let x = tableX;
      doc.setDrawColor(210);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);

      rowCells.forEach((lines, index) => {
        const column = scaledColumns[index];
        doc.rect(x, cursorY, column.width, rowHeight);
        doc.text(lines, x + rowPadding, cursorY + rowPadding + 9);
        x += column.width;
      });

      cursorY += rowHeight + 10;

      doc.save(`report-${report.id}.pdf`);
    } catch {
      setPdfError("Gagal membuat PDF report.");
    } finally {
      setIsPdfDownloading(false);
    }
  };

  const taskAssignment = report?.task_assignment ?? null;
  const photos = report?.photos ?? [];
  const taskLabel = taskAssignment?.task?.description?.trim() || taskAssignment?.task_id?.toString() || "-";
  const routeLabel = taskAssignment?.task?.route?.trim() || "-";
  const groupLabel = formatGroupLabel(taskAssignment?.group ?? null, taskAssignment?.group_id ?? null);
  const plougLabel = formatPlougLabel(taskAssignment?.ploug ?? null, report?.ploug_id ?? taskAssignment?.ploug_id ?? null);
  const periodLabel = formatPeriodLabel(taskAssignment?.period ?? null, report?.period_id ?? taskAssignment?.period_id ?? null);
  const shiftLabel = formatShiftLabel(taskAssignment?.shift_timeslot ?? null, taskAssignment?.shift_timeslot_id ?? null);

  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <Link
          href="/dashboard/report"
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Report
        </Link>

        {pdfError && !loading && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">{pdfError}</div>
        )}

        {loading && (
          <div className="rounded-3xl bg-white p-8 shadow-sm">
            <div className="flex items-center gap-3 text-sm text-gray-600">
              <Loader2 className="h-4 w-4 animate-spin text-[#a21928]" />
              Memuat detail report...
            </div>
          </div>
        )}

        {error && !loading && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 shadow-sm">{error}</div>
        )}

        {!loading && !error && report && (
          <>
            <div className="rounded-3xl bg-white p-6 shadow-sm md:p-8">
              <div className="flex flex-col gap-4 border-b border-gray-100 pb-6 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#a21928]">Report #{report.id}</p>
                  <h1 className="mt-2 text-3xl font-bold text-gray-900">{report.incident?.trim() || "Detail Report"}</h1>
                  <p className="mt-2 text-sm text-gray-600">
                    Dibuat pada {formatDateTime(report.created_at)}
                    {report.updated_at ? ` • Diperbarui ${formatDateTime(report.updated_at)}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-[#a21928]/10 px-3 py-1 text-[#a21928]">{plougLabel}</span>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">{groupLabel}</span>
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-700">{periodLabel}</span>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{shiftLabel}</span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isPdfDownloading}
                  className="inline-flex items-center gap-2 rounded-full bg-[#a21928] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#8d1421] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <Download className={`h-4 w-4 ${isPdfDownloading ? "animate-bounce" : ""}`} />
                  {isPdfDownloading ? "Membuat PDF..." : "Download PDF"}
                </button>
              </div>

              <div className="mt-6 grid gap-4 lg:grid-cols-3">
                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    <CalendarDays className="h-4 w-4 text-[#a21928]" />
                    Jam
                  </div>
                  <p className="mt-2 text-sm text-gray-700">{report.time || "-"}</p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    <UserCircle2 className="h-4 w-4 text-[#a21928]" />
                    Sasaran
                  </div>
                  <p className="mt-2 text-sm text-gray-700">{taskLabel}</p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    <MapPin className="h-4 w-4 text-[#a21928]" />
                    Rute
                  </div>
                  <p className="mt-2 text-sm text-gray-700">{routeLabel}</p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-gray-200 p-5">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-gray-500">Kejadian</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-gray-800">{report.incident || "-"}</p>
                </section>
                <section className="rounded-2xl border border-gray-200 p-5">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-gray-500">Uraian</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-gray-800">{report.description || "-"}</p>
                </section>
                <section className="rounded-2xl border border-gray-200 p-5">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-gray-500">Tindakan</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-gray-800">{report.actions || "-"}</p>
                </section>
                <section className="rounded-2xl border border-gray-200 p-5">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-gray-500">Keterangan</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-gray-800">{report.explanation || "-"}</p>
                </section>
              </div>
            </div>

            <div className="rounded-3xl bg-white p-6 shadow-sm md:p-8">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Photos</h2>
                  <p className="mt-1 text-sm text-gray-600">Foto yang terhubung ke report ini.</p>
                </div>
                <span className="rounded-full bg-[#a21928]/10 px-3 py-1 text-xs font-semibold text-[#a21928]">{photos.length} foto</span>
              </div>

              {photos.length === 0 ? (
                <div className="mt-6 rounded-2xl bg-gray-50 p-5 text-sm text-gray-600">Tidak ada foto pada report ini.</div>
              ) : (
                <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {photos.map((photo: ReportPhotoItem, index) => {
                    const photoId = photo.id ?? index;
                    const photoUrl = photo.id ? photoUrls[photo.id] : "";
                    const fileName = photo.photo_name || photo.filename || `Foto ${index + 1}`;

                    return (
                      <div key={`${photoId}-${index}`} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                        {photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={photoUrl} alt={fileName} className="h-52 w-full object-cover" />
                        ) : (
                          <div className="flex h-52 items-center justify-center bg-gray-100 text-sm text-gray-500">Preview tidak tersedia</div>
                        )}
                        <div className="space-y-2 p-4">
                          <p className="line-clamp-2 text-sm font-semibold text-gray-900">{fileName}</p>
                          <p className="text-xs text-gray-500">{photo.id ? `ID ${photo.id}` : "Tanpa ID"}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
