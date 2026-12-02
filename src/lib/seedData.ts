import { AttendanceRecord, Employee, LeaveRequest } from "@/types/hr";

export const DIVISIONS = [
  "IT & Sistem",
  "HR & Umum",
  "Keuangan",
  "Operasional",
  "Marketing",
] as const;

export const BRANCHES = ["Jakarta", "Surabaya", "Bandung"] as const;

export const GPS_LOCATIONS = [
  "Kantor Pusat Jakarta (-6.2088, 106.8456)",
  "Cabang Surabaya (-7.2575, 112.7521)",
  "Cabang Bandung (-6.9175, 107.6191)",
  "WFH / Kunjungan Lapangan (GPS Verified)",
] as const;

export const SEED_EMPLOYEES: Employee[] = [
  { id: "e1", nip: "SG-2026-001", fullName: "Wildan Syukur Santoso", division: "HR & Umum", position: "HR Manager", branch: "Jakarta", salary: 12500000, status: "Aktif" },
  { id: "e2", nip: "SG-2026-002", fullName: "Bagas Prakoso", division: "IT & Sistem", position: "Senior Cloud Engineer", branch: "Jakarta", salary: 11800000, status: "Aktif" },
  { id: "e3", nip: "SG-2026-003", fullName: "Sinta Dewi Lestari", division: "Keuangan", position: "Finance Analyst", branch: "Jakarta", salary: 8500000, status: "Aktif" },
  { id: "e4", nip: "SG-2026-004", fullName: "Rizky Ramadhan", division: "Operasional", position: "Koordinator Cabang", branch: "Surabaya", salary: 7800000, status: "Aktif" },
  { id: "e5", nip: "SG-2026-005", fullName: "Putri Ayu Wulandari", division: "Marketing", position: "Digital Marketing Lead", branch: "Bandung", salary: 8200000, status: "Aktif" },
  { id: "e6", nip: "SG-2026-006", fullName: "Fajar Nugroho", division: "Operasional", position: "Supervisor Logistik", branch: "Surabaya", salary: 6900000, status: "Cuti" },
  { id: "e7", nip: "SG-2026-007", fullName: "Nabila Khairunnisa", division: "IT & Sistem", position: "Frontend Developer", branch: "Jakarta", salary: 9200000, status: "Aktif" },
];

export const SEED_ATTENDANCES: AttendanceRecord[] = [
  { id: "a1", employeeName: "Wildan Syukur Santoso", type: "Masuk", location: "Kantor Pusat Jakarta (-6.2088, 106.8456)", status: "Tepat Waktu", createdAt: "2026-12-02T07:52:00Z" },
  { id: "a2", employeeName: "Bagas Prakoso", type: "Masuk", location: "Kantor Pusat Jakarta (-6.2088, 106.8456)", status: "Tepat Waktu", createdAt: "2026-12-02T07:58:00Z" },
  { id: "a3", employeeName: "Rizky Ramadhan", type: "Masuk", location: "Cabang Surabaya (-7.2575, 112.7521)", status: "Terlambat", createdAt: "2026-12-02T08:19:00Z" },
  { id: "a4", employeeName: "Putri Ayu Wulandari", type: "Masuk", location: "Cabang Bandung (-6.9175, 107.6191)", status: "Tepat Waktu", createdAt: "2026-12-02T07:55:00Z" },
];

export const SEED_LEAVES: LeaveRequest[] = [
  { id: "lv1", employeeName: "Fajar Nugroho", leaveType: "Cuti Tahunan", days: 3, reason: "Acara keluarga di luar kota", status: "Disetujui", createdAt: "2026-12-01T09:00:00Z" },
  { id: "lv2", employeeName: "Sinta Dewi Lestari", leaveType: "Sakit", days: 1, reason: "Demam dan perlu istirahat (surat dokter terlampir)", status: "Pending", createdAt: "2026-12-02T08:10:00Z" },
  { id: "lv3", employeeName: "Nabila Khairunnisa", leaveType: "Izin Khusus", days: 2, reason: "Urusan administrasi keluarga", status: "Pending", createdAt: "2026-12-02T08:30:00Z" },
];

export function formatRp(n: number): string {
  return `Rp ${Number(n || 0).toLocaleString("id-ID")}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const p = (x: number) => String(x).padStart(2, "0");
  return `${p(d.getDate())} ${m[d.getMonth()]} ${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [
    headers.map(esc).join(","),
    ...rows.map((r) => r.map(esc).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
