"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  Download,
  LogOut,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  AttendanceRecord,
  Employee,
  EmployeePayload,
  HrRole,
  HrTab,
  HrUser,
  LeavePayload,
  LeaveRequest,
} from "@/types/hr";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  createEmployeeRecord,
  createLeaveRequest,
  decideLeaveRequest,
  deleteEmployeeRecord,
  fetchHrData,
  getCurrentHrUser,
  recordSmartAttendance,
  resetLocalHrDemo,
  signOutHr,
  updateEmployeeRecord,
} from "@/lib/hrService";
import {
  downloadCSV,
  formatDateTime,
  formatRp,
  GPS_LOCATIONS,
} from "@/lib/seedData";
import LoginView from "@/components/LoginView";
import EmployeeModal from "@/components/EmployeeModal";
import LeaveModal from "@/components/LeaveModal";

const DEMO_USERS: Record<HrRole, HrUser> = {
  hr_admin: {
    id: "demo-hr",
    fullName: "Wildan Syukur Santoso",
    email: "wildan@santosogroup.co.id",
    role: "hr_admin",
  },
  staff: {
    id: "demo-staff",
    fullName: "Bagas Prakoso",
    email: "bagas@santosogroup.co.id",
    role: "staff",
  },
};

const DIV_COLORS = [
  "bg-indigo-600",
  "bg-orange-500",
  "bg-emerald-600",
  "bg-sky-600",
  "bg-violet-600",
];

function formatClock(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const m = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  return {
    time: `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} WIB`,
    date: `${days[d.getDay()]}, ${p(d.getDate())} ${m[d.getMonth()]} ${d.getFullYear()}`,
  };
}

export default function SantosoHRApp() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<HrUser | null>(null);
  const [tab, setTab] = useState<HrTab>("dashboard");

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [syncing, setSyncing] = useState(false);

  // Live clock (deferred to client effect for Next.js 16 static prerender)
  const [clock, setClock] = useState({
    time: "--:--:-- WIB",
    date: "Sinkronisasi waktu...",
  });
  const [selectedLoc, setSelectedLoc] = useState<string>(GPS_LOCATIONS[0]);
  const [lastAttMsg, setLastAttMsg] = useState<string | null>(null);

  // Filters
  const [empSearch, setEmpSearch] = useState("");
  const [divFilter, setDivFilter] = useState("ALL");

  // Modals
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<{
    id: number;
    text: string;
    tone: "success" | "warning" | "error";
  } | null>(null);

  const showToast = useCallback(
    (text: string, tone: "success" | "warning" | "error" = "success") => {
      const id = Date.now();
      setToast({ id, text, tone });
      setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 2900);
    },
    []
  );

  useEffect(() => {
    const raf = requestAnimationFrame(() => setClock(formatClock(new Date())));
    const id = setInterval(() => setClock(formatClock(new Date())), 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (isSupabaseConfigured) {
        const profile = await getCurrentHrUser();
        if (active) {
          setUser(profile);
          setBooting(false);
        }
      } else if (active) {
        setUser(DEMO_USERS.hr_admin);
        setBooting(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchHrData()
      .then((res) => {
        if (!active) return;
        setEmployees(res.employees);
        setAttendances(res.attendances);
        setLeaves(res.leaves);
      })
      .catch((err) => {
        if (!active) return;
        showToast(
          err instanceof Error ? err.message : "Gagal memuat data HRIS.",
          "error"
        );
      });
    return () => {
      active = false;
    };
  }, [user, showToast]);

  const manualRefresh = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await fetchHrData();
      setEmployees(res.employees);
      setAttendances(res.attendances);
      setLeaves(res.leaves);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal sinkronisasi.",
        "error"
      );
    } finally {
      setSyncing(false);
    }
  }, [showToast]);

  const metrics = useMemo(() => {
    const totalEmp = employees.length;
    const presentCount = new Set(
      attendances.filter((a) => a.type === "Masuk").map((a) => a.employeeName)
    ).size;
    const presentPct =
      totalEmp > 0
        ? Math.min(100, Math.round((presentCount / totalEmp) * 100))
        : 0;
    const pendingLeaves = leaves.filter((l) => l.status === "Pending").length;

    const divMap: Record<
      string,
      { div: string; count: number; totalSalary: number }
    > = {};
    for (const e of employees) {
      if (!divMap[e.division]) {
        divMap[e.division] = { div: e.division, count: 0, totalSalary: 0 };
      }
      divMap[e.division].count += 1;
      divMap[e.division].totalSalary += e.salary;
    }
    const divRows = Object.values(divMap).sort((a, b) => b.count - a.count);
    const maxDivCount = Math.max(...divRows.map((d) => d.count), 1);
    const grandSalary = divRows.reduce((s, r) => s + r.totalSalary, 0);

    return {
      totalEmp,
      presentCount,
      presentPct,
      pendingLeaves,
      divRows,
      maxDivCount,
      grandSalary,
    };
  }, [employees, attendances, leaves]);

  const divisionList = useMemo(
    () => [...new Set(employees.map((e) => e.division))].sort(),
    [employees]
  );

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return employees.filter((e) => {
      const mq =
        !q ||
        e.nip.toLowerCase().includes(q) ||
        e.fullName.toLowerCase().includes(q) ||
        e.position.toLowerCase().includes(q) ||
        e.division.toLowerCase().includes(q);
      return mq && (divFilter === "ALL" || e.division === divFilter);
    });
  }, [employees, empSearch, divFilter]);

  async function handleSmartAttendance(type: "Masuk" | "Pulang") {
    if (!user) return;
    try {
      const rec = await recordSmartAttendance(
        user.fullName,
        type,
        selectedLoc
      );
      setAttendances((prev) => [rec, ...prev]);
      setLastAttMsg(
        `Absen ${type} tercatat: ${rec.employeeName} (${formatDateTime(
          rec.createdAt
        )}) — ${rec.status}`
      );
      showToast(`Absen ${type} berhasil dicatat (${rec.status})`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mencatat absensi.",
        "error"
      );
    }
  }

  async function handleSaveEmployee(
    payload: EmployeePayload,
    editing: Employee | null
  ) {
    if (editing) {
      const updated = await updateEmployeeRecord(editing.id, payload);
      setEmployees((prev) =>
        prev.map((e) => (e.id === updated.id ? updated : e))
      );
      showToast(`Data ${updated.fullName} diperbarui`);
    } else {
      const created = await createEmployeeRecord(payload);
      setEmployees((prev) => [created, ...prev]);
      showToast(`Karyawan baru ${created.fullName} ditambahkan`);
    }
  }

  async function handleDeleteEmployee(e: Employee) {
    if (!user || user.role !== "hr_admin") {
      showToast("Akses ditolak: Hanya HR Admin yang dapat menghapus", "error");
      return;
    }
    try {
      await deleteEmployeeRecord(e.id);
      setEmployees((prev) => prev.filter((x) => x.id !== e.id));
      showToast(`Karyawan ${e.fullName} dihapus`, "warning");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus karyawan.",
        "error"
      );
    }
  }

  async function handleCreateLeave(payload: LeavePayload) {
    const created = await createLeaveRequest(payload);
    setLeaves((prev) => [created, ...prev]);
    showToast("Pengajuan cuti berhasil dikirim");
  }

  async function handleDecideLeave(
    id: string,
    status: "Disetujui" | "Ditolak"
  ) {
    if (!user || user.role !== "hr_admin") return;
    try {
      const updated = await decideLeaveRequest(id, status);
      setLeaves((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      showToast(`Pengajuan cuti ${status.toLowerCase()}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memproses persetujuan.",
        "error"
      );
    }
  }

  async function handleLogout() {
    if (isSupabaseConfigured) await signOutHr();
    setUser(null);
  }

  function handleExportEmployees() {
    downloadCSV(
      "santosohr-karyawan.csv",
      ["NIP", "Nama", "Divisi", "Jabatan", "Cabang", "Gaji Pokok", "Status"],
      employees.map((e) => [
        e.nip,
        e.fullName,
        e.division,
        e.position,
        e.branch,
        e.salary,
        e.status,
      ])
    );
    showToast("Data Karyawan (.csv) diunduh");
  }

  function handleExportAttendances() {
    downloadCSV(
      "santosohr-absensi.csv",
      ["Waktu", "Pegawai", "Jenis", "Lokasi GPS", "Status"],
      attendances.map((a) => [
        formatDateTime(a.createdAt),
        a.employeeName,
        a.type,
        a.location,
        a.status,
      ])
    );
    showToast("Riwayat Absensi (.csv) diunduh");
  }

  function handlePrintPDF() {
    setTab("reports");
    setTimeout(() => window.print(), 180);
  }

  function handleResetDemo() {
    const fresh = resetLocalHrDemo();
    setEmployees(fresh.employees);
    setAttendances(fresh.attendances);
    setLeaves(fresh.leaves);
    showToast("Data demo PT Santoso Group dikembalikan ke awal");
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f3f5fa] text-slate-600 text-sm">
        Memuat SantosoHR Cloud...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onSuccess={(u) => {
          setUser(u);
          showToast(`Selamat datang, ${u.fullName}`);
        }}
        onDemoLogin={(role) => {
          setUser(DEMO_USERS[role]);
          showToast(
            `Masuk sebagai ${DEMO_USERS[role].fullName} (${
              role === "hr_admin" ? "HR Admin" : "Karyawan"
            })`
          );
        }}
      />
    );
  }

  const isHR = user.role === "hr_admin";

  return (
    <div className="min-h-screen flex flex-col bg-[#f3f5fa] text-slate-900">
      {/* Toast */}
      {toast && (
        <div className="no-print fixed bottom-4 right-4 z-50 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-xl flex items-center gap-2.5 text-xs">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              toast.tone === "error"
                ? "bg-red-500"
                : toast.tone === "warning"
                ? "bg-orange-500"
                : "bg-emerald-500"
            }`}
          />
          <span className="font-semibold text-slate-800">{toast.text}</span>
        </div>
      )}

      {/* TOP CORPORATE INDIGO HEADER + CRISP WHITE UNDERLINE SUB-TABS */}
      <header className="no-print sticky top-0 z-30 shadow-sm">
        <div className="bg-[#28226e] text-white border-b-2 border-orange-500">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-orange-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                SH
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm sm:text-base text-white">
                    SantosoHR Cloud
                  </span>
                  <span className="hidden sm:inline text-xs px-2 py-0.5 rounded font-semibold bg-white/15 text-orange-200 border border-white/20">
                    PT Santoso Group
                  </span>
                </div>
                <div className="text-xs text-indigo-200 truncate">
                  Sistem Informasi Kepegawaian (HRIS) &amp; Absensi Cerdas
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {!isSupabaseConfigured ? (
                <div className="flex items-center bg-indigo-950/60 border border-white/15 rounded-lg p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setUser(DEMO_USERS.hr_admin)}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      isHR
                        ? "bg-orange-600 text-white font-semibold"
                        : "text-indigo-200 hover:text-white"
                    }`}
                  >
                    HR Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => setUser(DEMO_USERS.staff)}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      !isHR
                        ? "bg-orange-600 text-white font-semibold"
                        : "text-indigo-200 hover:text-white"
                    }`}
                  >
                    Karyawan
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={manualRefresh}
                  disabled={syncing}
                  title="Refresh data"
                  className="p-1.5 rounded-lg bg-white/10 border border-white/15 text-white hover:bg-white/20 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 border border-white/20 text-white hover:bg-white/20 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>

        {/* WHITE UNDERLINE SUB-NAVIGATION */}
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 overflow-x-auto">
            <nav className="flex items-center gap-6 whitespace-nowrap text-xs sm:text-sm">
              {(
                [
                  ["dashboard", "Dashboard & Absensi Cerdas"],
                  ["employees", "Data Karyawan (CRUD)"],
                  ["leaves", "Absensi & Cuti"],
                  ["reports", "Laporan SDM & Payroll"],
                ] as [HrTab, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`py-3 flex items-center gap-2 transition-colors border-b-2 cursor-pointer ${
                    tab === k
                      ? "border-[#4338ca] text-[#4338ca] font-bold"
                      : "border-transparent text-slate-600 hover:text-slate-900 font-medium"
                  }`}
                >
                  <span>{label}</span>
                  {k === "leaves" && (
                    <span className="text-xs px-1.5 py-0.5 rounded-full font-mono tabular-nums bg-orange-100 text-orange-700 border border-orange-200">
                      {metrics.pendingLeaves}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <main className="print-full flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!isSupabaseConfigured && (
          <div className="no-print rounded-xl px-4 py-2.5 bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-800">
            <span>
              <strong>Mode Demo Lokal:</strong> Tambahkan{" "}
              <code className="font-mono bg-white px-1 py-0.5 rounded border border-indigo-200">
                NEXT_PUBLIC_SUPABASE_URL
              </code>{" "}
              &amp;{" "}
              <code className="font-mono bg-white px-1 py-0.5 rounded border border-indigo-200">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>{" "}
              untuk mengaktifkan Supabase Cloud DB &amp; Auth RBAC.
            </span>
            <button
              type="button"
              onClick={handleResetDemo}
              className="underline font-bold hover:text-indigo-950 cursor-pointer"
            >
              Reset Data Demo
            </button>
          </div>
        )}

        {/* Print Header */}
        <div className="hidden print:block pb-4 border-b border-slate-300">
          <h2 className="text-xl font-bold text-slate-900">
            Laporan Kepegawaian &amp; Kehadiran &mdash; PT Santoso Group
            (SantosoHR Cloud)
          </h2>
          <p className="text-xs text-slate-600">
            Wildan Syukur Santoso (241011700250) | Dicetak: {clock.date},{" "}
            {clock.time}
          </p>
        </div>

        {/* ==================== TAB 1: DASHBOARD & SMART ATTENDANCE ==================== */}
        {tab === "dashboard" && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Smart Attendance Card */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col justify-between">
                <div className="p-5 bg-[#28226e] text-white space-y-1 border-b-4 border-orange-500">
                  <div className="flex items-center justify-between text-xs text-indigo-200">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      ABSENSI CERDAS REAL-TIME
                    </span>
                    <span className="font-mono">{clock.date}</span>
                  </div>
                  <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight pt-1">
                    {clock.time}
                  </div>
                  <div className="text-xs text-indigo-100 pt-1">
                    {user.fullName} &bull; {isHR ? "HR Admin" : "Karyawan"}
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-orange-600" />
                      <span>Verifikasi Lokasi Kerja (GPS Geofencing)</span>
                    </label>
                    <select
                      value={selectedLoc}
                      onChange={(e) => setSelectedLoc(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                    >
                      {GPS_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleSmartAttendance("Masuk")}
                      className="py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold bg-[#4338ca] hover:bg-[#3730a3] text-white shadow-sm cursor-pointer"
                    >
                      Absen Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSmartAttendance("Pulang")}
                      className="py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold bg-orange-600 hover:bg-orange-500 text-white shadow-sm cursor-pointer"
                    >
                      Absen Pulang
                    </button>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    {lastAttMsg ? (
                      <span className="text-emerald-700 font-semibold">
                        {lastAttMsg}
                      </span>
                    ) : (
                      "Klik Absen Masuk atau Absen Pulang untuk mencatat kehadiran otomatis beserta lokasi GPS."
                    )}
                  </div>
                </div>
              </div>

              {/* KPIs + Division Chart */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-1">
                    <div className="text-xs font-medium text-slate-500">
                      Total Karyawan
                    </div>
                    <div className="text-2xl font-bold tabular-nums text-slate-900">
                      {metrics.totalEmp}
                    </div>
                    <div className="text-xs font-medium text-indigo-600">
                      Aktif tercatat
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-1">
                    <div className="text-xs font-medium text-slate-500">
                      Hadir Hari Ini
                    </div>
                    <div className="text-2xl font-bold tabular-nums text-emerald-600">
                      {metrics.presentCount}
                    </div>
                    <div className="text-xs text-slate-500">
                      {metrics.presentPct}% kehadiran
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-1">
                    <div className="text-xs font-medium text-slate-500">
                      Cuti Pending
                    </div>
                    <div className="text-2xl font-bold tabular-nums text-orange-600">
                      {metrics.pendingLeaves}
                    </div>
                    <div className="text-xs text-slate-500">Butuh approval</div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-1">
                    <div className="text-xs font-medium text-slate-500">
                      Total Divisi
                    </div>
                    <div className="text-2xl font-bold tabular-nums text-slate-900">
                      {metrics.divRows.length}
                    </div>
                    <div className="text-xs text-slate-500">
                      PT Santoso Group
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3.5 flex-1">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Sebaran Karyawan per Divisi
                      </h2>
                      <p className="text-xs text-slate-500">
                        Agregasi otomatis dari master data kepegawaian
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("employees")}
                      className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                    >
                      Kelola Pegawai &rarr;
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {metrics.divRows.map((row, idx) => (
                      <div key={row.div} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-slate-800">
                            {row.div}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {row.count} pegawai
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              DIV_COLORS[idx % DIV_COLORS.length]
                            }`}
                            style={{
                              width: `${Math.round(
                                (row.count / metrics.maxDivCount) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Attendance Preview */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Log Absensi Cerdas Terbaru
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pencatatan real-time beserta status ketepatan waktu &amp;
                    lokasi GPS
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("leaves")}
                  className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                >
                  Lihat semua &rarr;
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[650px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Waktu</th>
                      <th className="py-2 px-3 font-semibold">Pegawai</th>
                      <th className="py-2 px-3 font-semibold">Jenis</th>
                      <th className="py-2 px-3 font-semibold">Lokasi GPS</th>
                      <th className="py-2 pl-3 font-semibold text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {attendances.slice(0, 5).map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-mono whitespace-nowrap text-slate-500">
                          {formatDateTime(a.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {a.employeeName}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold border ${
                              a.type === "Masuk"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-orange-50 text-orange-700 border-orange-200"
                            }`}
                          >
                            {a.type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {a.location}
                        </td>
                        <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold border ${
                              a.status === "Terlambat"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 2: DATA KARYAWAN (CRUD) ==================== */}
        {tab === "employees" && (
          <section className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
              <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    placeholder="Cari NIP, nama karyawan, jabatan, atau divisi..."
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={divFilter}
                    onChange={(e) => setDivFilter(e.target.value)}
                    className="rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                  >
                    <option value="ALL">Semua Divisi</option>
                    {divisionList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!isHR}
                    onClick={() => {
                      setEditingEmp(null);
                      setEmpModalOpen(true);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      isHR
                        ? "bg-[#4338ca] hover:bg-[#3730a3] text-white shadow-sm cursor-pointer"
                        : "bg-slate-200 text-slate-400 cursor-not-allowed"
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Karyawan</span>
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Menampilkan {filteredEmployees.length} dari {employees.length}{" "}
                  karyawan
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold border ${
                    isHR
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-orange-50 text-orange-700 border-orange-200"
                  }`}
                >
                  {isHR
                    ? "HR Admin: Akses Penuh (CRUD + Gaji + Hapus)"
                    : "Karyawan: Gaji & Edit/Hapus Dikunci (RBAC)"}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                      <th className="py-3 px-4 font-semibold">
                        NIP &amp; Nama Karyawan
                      </th>
                      <th className="py-3 px-3 font-semibold">
                        Divisi &amp; Jabatan
                      </th>
                      <th className="py-3 px-3 font-semibold">Cabang</th>
                      <th className="py-3 px-3 font-semibold text-right">
                        Gaji Pokok
                      </th>
                      <th className="py-3 px-3 font-semibold text-center">
                        Status
                      </th>
                      <th className="py-3 px-4 font-semibold text-right no-print">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredEmployees.map((e) => (
                      <tr
                        key={e.id}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="font-mono text-xs font-bold text-indigo-700">
                            {e.nip}
                          </div>
                          <div className="font-semibold text-sm text-slate-900">
                            {e.fullName}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-xs font-semibold text-slate-900">
                            {e.position}
                          </div>
                          <div className="text-xs text-slate-500">
                            {e.division}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600">
                          {e.branch}
                        </td>
                        <td className="py-3 px-3 text-right text-xs font-mono font-semibold tabular-nums text-slate-900">
                          {isHR ? formatRp(e.salary) : "••••••••"}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`text-xs px-2 py-0.5 rounded font-semibold border ${
                              e.status === "Aktif"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : e.status === "Cuti"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-red-50 text-red-700 border-red-200"
                            }`}
                          >
                            {e.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            disabled={!isHR}
                            onClick={() => {
                              setEditingEmp(e);
                              setEmpModalOpen(true);
                            }}
                            className={`px-2.5 py-1 rounded text-xs font-medium bg-slate-100 border border-slate-300 text-slate-700 mr-1.5 ${
                              isHR
                                ? "hover:bg-slate-200 cursor-pointer"
                                : "opacity-45 cursor-not-allowed"
                            }`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={!isHR}
                            onClick={() => handleDeleteEmployee(e)}
                            className={`px-2.5 py-1 rounded text-xs font-medium border ${
                              isHR
                                ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100 cursor-pointer"
                                : "border-slate-200 text-slate-400 opacity-50 cursor-not-allowed"
                            }`}
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 3: ABSENSI & CUTI ==================== */}
        {tab === "leaves" && (
          <section className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Pengajuan Cuti &amp; Persetujuan Digital
                </h2>
                <p className="text-xs text-slate-500">
                  Karyawan mengajukan cuti/izin online; HR Admin menyetujui atau
                  menolak dalam 1 klik.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeaveModalOpen(true)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-orange-600 hover:bg-orange-500 text-white whitespace-nowrap shadow-sm cursor-pointer"
              >
                + Ajukan Cuti / Izin
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {leaves.map((l) => (
                <div
                  key={l.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {l.employeeName}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded font-semibold border ${
                          l.status === "Disetujui"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : l.status === "Ditolak"
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {l.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      <strong className="text-slate-800">{l.leaveType}</strong>{" "}
                      &bull; {l.days} hari &bull; {formatDateTime(l.createdAt)}
                    </div>
                    <p className="text-xs text-slate-600">{l.reason}</p>
                  </div>
                  {l.status === "Pending" && isHR && (
                    <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecideLeave(l.id, "Ditolak")}
                        className="px-3 py-1 rounded text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 cursor-pointer"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecideLeave(l.id, "Disetujui")}
                        className="px-3 py-1 rounded text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        Setujui
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Seluruh Riwayat Absensi Cerdas
                </h3>
                <button
                  type="button"
                  onClick={handleExportAttendances}
                  className="px-3 py-1 rounded-lg text-xs font-medium bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Export Absensi CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                      <th className="py-3 px-4 font-semibold">Waktu</th>
                      <th className="py-3 px-3 font-semibold">Pegawai</th>
                      <th className="py-3 px-3 font-semibold">Tipe</th>
                      <th className="py-3 px-3 font-semibold">Lokasi GPS</th>
                      <th className="py-3 px-4 font-semibold text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {attendances.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(a.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-semibold text-slate-900">
                          {a.employeeName}
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold border ${
                              a.type === "Masuk"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-orange-50 text-orange-700 border-orange-200"
                            }`}
                          >
                            {a.type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600">
                          {a.location}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold border ${
                              a.status === "Terlambat"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 4: LAPORAN SDM & PAYROLL ==================== */}
        {tab === "reports" && (
          <section className="space-y-5">
            <div className="no-print bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Unduh &amp; Cetak Laporan HRIS Resmi
                </h2>
                <p className="text-xs text-slate-500">
                  Rekap kepegawaian, kehadiran, &amp; estimasi payroll PT
                  Santoso Group (CSV / PDF).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportEmployees}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#4338ca] hover:bg-[#3730a3] text-white shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Karyawan (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportAttendances}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Absensi (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintPDF}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak / PDF</span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Rekap SDM &amp; Estimasi Payroll per Divisi
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                      <th className="py-3 px-4 font-semibold">Divisi</th>
                      <th className="py-3 px-3 font-semibold text-center">
                        Jumlah Pegawai
                      </th>
                      <th className="py-3 px-3 font-semibold text-right">
                        Total Estimasi Gaji / Bln
                      </th>
                      <th className="py-3 px-4 font-semibold text-right">
                        Rata-Rata Gaji
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {metrics.divRows.map((r) => (
                      <tr key={r.div} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {r.div}
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums text-slate-700">
                          {r.count} pegawai
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {isHR ? formatRp(r.totalSalary) : "••••••••"}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                          {isHR
                            ? formatRp(Math.round(r.totalSalary / r.count))
                            : "••••••••"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-900">
                    <tr>
                      <td className="py-3 px-4">Total Keseluruhan</td>
                      <td className="py-3 px-3 text-center tabular-nums">
                        {metrics.totalEmp} pegawai
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {isHR ? formatRp(metrics.grandSalary) : "••••••••"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {isHR && metrics.totalEmp > 0
                          ? formatRp(
                              Math.round(metrics.grandSalary / metrics.totalEmp)
                            )
                          : "••••••••"}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* MODALS */}
      {empModalOpen && (
        <EmployeeModal
          key={editingEmp?.id ?? "new-emp"}
          editing={editingEmp}
          onClose={() => setEmpModalOpen(false)}
          onSave={handleSaveEmployee}
        />
      )}

      {leaveModalOpen && (
        <LeaveModal
          key={user.id}
          defaultEmployee={user.fullName}
          onClose={() => setLeaveModalOpen(false)}
          onSubmit={handleCreateLeave}
        />
      )}
    </div>
  );
}
