"use client";

import Link from "next/link";
import { CalendarDays, Users } from "lucide-react";

export default function SchedulePage() {
  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Schedule</h1>
          <p className="mt-2 text-sm text-gray-600">Pilih schedule regu atau schedule ploug untuk melihat pengaturan jadwal.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Link
            href="/dashboard/schedule/regu"
            className="group rounded-2xl bg-white p-8 shadow-sm transition hover:shadow-lg hover:border-[#a21928]"
          >
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[#a21928]/10 group-hover:bg-[#a21928]/20 transition">
              <Users className="h-6 w-6 text-[#a21928]" />
            </div>
            <h2 className="text-2xl font-semibold text-gray-900 group-hover:text-[#a21928] transition">Schedule Regu</h2>
            <p className="mt-2 text-sm text-gray-600">
              Lihat pengaturan schedule untuk regu dengan tampilan kartu seperti menu grup.
            </p>
          </Link>

          <Link
            href="/dashboard/schedule/ploug"
            className="group rounded-2xl bg-white p-8 shadow-sm transition hover:shadow-lg hover:border-[#a21928]"
          >
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[#a21928]/10 group-hover:bg-[#a21928]/20 transition">
              <CalendarDays className="h-6 w-6 text-[#a21928]" />
            </div>
            <h2 className="text-2xl font-semibold text-gray-900 group-hover:text-[#a21928] transition">Schedule Ploug</h2>
            <p className="mt-2 text-sm text-gray-600">
              Lihat pengaturan schedule untuk ploug dengan pola UI yang konsisten.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}