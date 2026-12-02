"use client";

import React, { useState } from "react";
import { Lock, Mail, ShieldCheck, User } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { signInHr, signUpHr } from "@/lib/hrService";
import { HrRole, HrUser } from "@/types/hr";

interface LoginViewProps {
  onSuccess: (user: HrUser) => void;
  onDemoLogin: (role: HrRole) => void;
}

export default function LoginView({ onSuccess, onDemoLogin }: LoginViewProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("wildan@santosogroup.co.id");
  const [password, setPassword] = useState("SantosoHR2026!");
  const [role, setRole] = useState<HrRole>("hr_admin");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!isSupabaseConfigured) {
      onDemoLogin(role);
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const u = await signInHr(email, password);
        if (u) onSuccess(u);
      } else {
        const res = await signUpHr(
          fullName.trim() || "Karyawan Santoso",
          email,
          password,
          role
        );
        if (res.needsConfirmation) {
          setMessage({
            type: "success",
            text: "Akun terdaftar! Cek email untuk konfirmasi (atau matikan Confirm email di Supabase -> Sign In / Providers -> Email).",
          });
        } else if (res.user) {
          onSuccess(res.user);
        }
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Autentikasi gagal.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#f3f5fa] text-slate-900">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl shadow-indigo-950/5">
        <div className="p-6 text-center space-y-2 bg-[#28226e] text-white border-b-4 border-orange-500">
          <div className="w-11 h-11 rounded-xl bg-orange-600 text-white mx-auto flex items-center justify-center font-bold text-sm shadow-sm">
            SH
          </div>
          <h1 className="text-xl font-bold tracking-tight">SantosoHR Cloud</h1>
          <p className="text-xs text-indigo-100">
            PT Santoso Group &mdash; HRIS &amp; Absensi Cerdas
          </p>
        </div>

        <div className="p-6 space-y-4">
          {isSupabaseConfigured && (
            <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setMessage(null);
                }}
                className={`py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                  mode === "login"
                    ? "bg-[#4338ca] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Masuk (Login)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setMessage(null);
                }}
                className={`py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                  mode === "register"
                    ? "bg-[#4338ca] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Daftar Akun
              </button>
            </div>
          )}

          {message && (
            <div
              className={`rounded-lg px-3.5 py-2.5 text-xs border ${
                message.type === "error"
                  ? "bg-red-50 border-red-200 text-red-700"
                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && isSupabaseConfigured && (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Wildan Syukur Santoso"
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Email Perusahaan
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                />
              </div>
            </div>

            {(mode === "register" || !isSupabaseConfigured) && (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">
                  Role Akses (RBAC)
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as HrRole)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                  >
                    <option value="hr_admin">
                      HR Admin (Akses Penuh, Approval &amp; Hapus)
                    </option>
                    <option value="staff">
                      Karyawan / Staff (Absensi &amp; Ajukan Cuti)
                    </option>
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg py-2.5 text-sm font-semibold bg-[#4338ca] hover:bg-[#3730a3] text-white transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
            >
              {loading
                ? "Memproses..."
                : mode === "register" && isSupabaseConfigured
                ? "Daftar & Masuk"
                : "Masuk ke SantosoHR"}
            </button>
          </form>

          {!isSupabaseConfigured && (
            <div className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onDemoLogin("hr_admin")}
                className="rounded-lg py-2 text-xs font-semibold bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-800 cursor-pointer"
              >
                Demo HR Admin
              </button>
              <button
                type="button"
                onClick={() => onDemoLogin("staff")}
                className="rounded-lg py-2 text-xs font-semibold bg-orange-50 border border-orange-200 hover:bg-orange-100 text-orange-800 cursor-pointer"
              >
                Demo Karyawan
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
