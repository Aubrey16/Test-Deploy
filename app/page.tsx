"use client";

import Image from "next/image";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type LoginErrorBody = {
  detail?: string | Array<{ msg?: string }>;
};

export default function LoginPage() {
  const router = useRouter();
  const apiBaseUrl = useMemo(
    () => (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, ""),
    []
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!apiBaseUrl) {
      setErrorMessage("Konfigurasi API belum diset. Isi NEXT_PUBLIC_API_BASE_URL di .env.local.");
      return;
    }

    if (!email.trim() || !password.trim()) {
      setErrorMessage("Email dan password wajib diisi.");
      return;
    }

    try {
      setIsLoading(true);

      const response = await fetch(`${apiBaseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!response.ok) {
        const errorData = (await response.json().catch(() => null)) as LoginErrorBody | null;
        const detail = errorData?.detail;

        if (typeof detail === "string" && detail.length > 0) {
          setErrorMessage(detail);
        } else if (Array.isArray(detail) && detail.length > 0) {
          setErrorMessage(detail[0]?.msg ?? "Login gagal.");
        } else {
          setErrorMessage("Login gagal. Cek email dan password.");
        }
        return;
      }

      const data = await response.json();
      localStorage.setItem("gilar_access_token", data.access_token ?? "");
      localStorage.setItem("gilar_token_type", data.token_type ?? "bearer");
      localStorage.setItem("gilar_user_email", email.trim());

      try {
        const meResponse = await fetch(`${apiBaseUrl}/users/me`, {
          headers: {
            Authorization: `Bearer ${data.access_token ?? ""}`,
          },
        });

        if (meResponse.ok) {
          const me = (await meResponse.json()) as { profile_id?: number | null; profile?: { id?: number | null } };
          const profileId = me.profile_id ?? me.profile?.id ?? null;
          if (typeof profileId === "number") {
            localStorage.setItem("gilar_profile_id", String(profileId));
          }
        }
      } catch {
        // Ignore and continue; pages can retry /users/me later.
      }

      router.push("/dashboard/laporan");
    } catch {
      setErrorMessage("Tidak bisa terhubung ke server. Pastikan backend berjalan.");
    } finally {
      setIsLoading(false);
    }
  };



  return (
    <div className="relative min-h-screen overflow-hidden bg-[#d9d9d9]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_20%,rgba(255,255,255,0.22),transparent_35%),radial-gradient(circle_at_88%_80%,rgba(255,255,255,0.2),transparent_35%)]" />

      <div className="relative grid min-h-screen grid-cols-1 md:grid-cols-2">
        <section className="flex items-center justify-center px-6 py-12 md:px-10">
          <div className="w-full max-w-107.5 rounded-2xl border border-white/45 bg-white/75 p-6 shadow-[0_16px_45px_rgba(0,0,0,0.16)] backdrop-blur-sm">
            <div className="mb-7 text-center">
              <h1 className="text-4xl font-extrabold tracking-tight text-[#2f2f2f]">Login</h1>
              <p className="mt-2 text-sm text-[#575757]">Masuk ke dashboard GILAR untuk mulai patroli.</p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-[#343434]">Email</span>
                <input
                  type="email"
                  name="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="officer@gilar.dev"
                  className="h-11 w-full rounded-lg border border-[#c8c8c8] bg-white px-3 text-sm text-[#1f1f1f] shadow-inner outline-none transition focus:border-[#8a6f3f] focus:ring-2 focus:ring-[#d4b57a]/30"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-[#343434]">Password</span>
                <input
                  type="password"
                  name="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-[#c8c8c8] bg-white px-3 text-sm text-[#1f1f1f] shadow-inner outline-none transition focus:border-[#8a6f3f] focus:ring-2 focus:ring-[#d4b57a]/30"
                />
              </label>

              {errorMessage && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="mt-2 h-11 w-full rounded-lg bg-[#2c2d31] text-sm font-semibold text-white transition hover:bg-[#1f2023] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading ? "Signing in..." : "Sign In"}
              </button>



              <button
                type="button"
                className="inline-flex text-sm text-[#3a3a3a] underline underline-offset-2 transition hover:text-[#161616]"
              >
                Forgot password?
              </button>
            </form>
          </div>
        </section>

        <section className="relative hidden items-center justify-center border-l border-black/5 md:flex">
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.3),transparent_40%)]" />
          <div className="relative text-center">
            <Image
              src="/logo_gilar_no_bg.png"
              alt="Logo GILAR"
              width={420}
              height={420}
              priority
              className="drop-shadow-[0_22px_35px_rgba(0,0,0,0.24)]"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
