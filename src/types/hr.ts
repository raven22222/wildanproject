export type HrRole = "hr_admin" | "staff";

export type HrTab = "dashboard" | "employees" | "leaves" | "reports";

export interface HrUser {
  id: string;
  fullName: string;
  email: string;
  role: HrRole;
}

export interface Employee {
  id: string;
  nip: string;
  fullName: string;
  division: string;
  position: string;
  branch: string;
  salary: number;
  status: "Aktif" | "Cuti" | "Nonaktif";
}

export interface EmployeePayload {
  nip: string;
  fullName: string;
  division: string;
  position: string;
  branch: string;
  salary: number;
  status: "Aktif" | "Cuti" | "Nonaktif";
}

export interface AttendanceRecord {
  id: string;
  employeeName: string;
  type: "Masuk" | "Pulang";
  location: string;
  status: string;
  createdAt: string;
}

export interface LeaveRequest {
  id: string;
  employeeName: string;
  leaveType: string;
  days: number;
  reason: string;
  status: "Pending" | "Disetujui" | "Ditolak";
  createdAt: string;
}

export interface LeavePayload {
  employeeName: string;
  leaveType: string;
  days: number;
  reason: string;
}
