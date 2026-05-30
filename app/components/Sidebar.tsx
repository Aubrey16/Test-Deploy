"use client";

import Image from "next/image";
import { CalendarDays, ClipboardList, FileText, LogOut, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import NavigationLink from "./NavigationLink";

export default function Sidebar() {
  const router = useRouter();
  const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");

  const handleLogout = async () => {
    const token = localStorage.getItem("gilar_access_token");
    
    // Call logout endpoint
    if (token && apiBaseUrl) {
      try {
        await fetch(`${apiBaseUrl}/auth/logout`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (error) {
        console.error("Logout error:", error);
      }
    }
    
    localStorage.removeItem("gilar_access_token");
    localStorage.removeItem("gilar_token_type");
    localStorage.removeItem("gilar_user_email");
    localStorage.removeItem("gilar_profile_id");
    localStorage.removeItem("gilar_access_token_expired_at");
    
    router.push("/");
  };

  return (
    <aside className="fixed left-0 top-0 z-50 flex h-full w-64 flex-col border-r border-gray-200 bg-white">
      <div className="border-b border-gray-200 p-6">
        <div className="mx-auto w-fit rounded-xl bg-gray-50 p-2 shadow-inner">
          <Image src="/logo_gilar_no_bg.png" alt="Logo GILAR" width={78} height={78} priority />
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        <NavigationLink href="/dashboard/laporan" icon={<FileText className="w-5 h-5" />}>
          Buat rencana
        </NavigationLink>
        <NavigationLink href="/dashboard/petugas" icon={<Users className="w-5 h-5" />}>
          Petugas
        </NavigationLink>
        <NavigationLink href="/dashboard/periode" icon={<CalendarDays className="w-5 h-5" />}>
          Periode
        </NavigationLink>
        <NavigationLink href="/dashboard/task-assignment" icon={<ClipboardList className="w-5 h-5" />}>
          Pembagian tugas
        </NavigationLink>
        <NavigationLink href="/dashboard/report" icon={<FileText className="w-5 h-5" />}>
          Report
        </NavigationLink>

        {/* Group section */}
        <div className="mt-4">
          {/* Grup header with icon */}
          <div className="flex items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold text-gray-900 bg-gray-50">
            <Users className="w-5 h-5 text-[#a21928]" />
            Grup
          </div>
          {/* Sub-items indented */}
          <div className="mt-2 space-y-1 pl-6">
            <NavigationLink
              href="/dashboard/grup/regu"
              icon={<Users className="w-4 h-4" />}
            >
              <span className="text-xs">Regu</span>
            </NavigationLink>
            <NavigationLink
              href="/dashboard/grup/ploug"
              icon={<Users className="w-4 h-4" />}
            >
              <span className="text-xs">Ploug</span>
            </NavigationLink>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold text-gray-900 bg-gray-50">
            <CalendarDays className="w-5 h-5 text-[#a21928]" />
            Schedule
          </div>
          <div className="mt-2 space-y-1 pl-6">
            <NavigationLink href="/dashboard/schedule/regu" icon={<Users className="w-4 h-4" />}>
              <span className="text-xs">Regu</span>
            </NavigationLink>
            <NavigationLink href="/dashboard/schedule/ploug" icon={<Users className="w-4 h-4" />}>
              <span className="text-xs">Ploug</span>
            </NavigationLink>
          </div>
        </div>
      </nav>

      <div className="border-t border-gray-200 p-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-medium text-gray-700 transition hover:bg-gray-100"
        >
          <LogOut className="h-5 w-5" />
          Logout
        </button>
      </div>
    </aside>
  );
}
