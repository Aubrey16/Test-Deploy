"use client";

import Link from "next/link";
import { Users } from "lucide-react";

export default function GrupPage() {
  return (
    <div className="min-h-screen bg-[#d9d9d9] p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Grup</h1>
          <p className="mt-2 text-sm text-gray-600">Kelola regu dan ploug dalam sistem.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Link
            href="/dashboard/grup/regu"
            className="group rounded-2xl bg-white p-8 shadow-sm transition hover:shadow-lg hover:border-[#a21928]"
          >
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[#a21928]/10 group-hover:bg-[#a21928]/20 transition">
              <Users className="h-6 w-6 text-[#a21928]" />
            </div>
            <h2 className="text-2xl font-semibold text-gray-900 group-hover:text-[#a21928] transition">Regu</h2>
            <p className="mt-2 text-sm text-gray-600">
              Lihat dan kelola daftar regu yang tersedia dalam sistem.
            </p>
          </Link>

          <Link
            href="/dashboard/grup/ploug"
            className="group rounded-2xl bg-white p-8 shadow-sm transition hover:shadow-lg hover:border-[#a21928]"
          >
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[#a21928]/10 group-hover:bg-[#a21928]/20 transition">
              <Users className="h-6 w-6 text-[#a21928]" />
            </div>
            <h2 className="text-2xl font-semibold text-gray-900 group-hover:text-[#a21928] transition">Ploug</h2>
            <p className="mt-2 text-sm text-gray-600">
              Lihat dan kelola daftar ploug sebagai sub-divisi regu.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
