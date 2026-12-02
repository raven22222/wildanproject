import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { SEED_ATTENDANCES, SEED_EMPLOYEES, SEED_LEAVES } from "@/lib/seedData";
import {
  AttendanceRecord,
  Employee,
  EmployeePayload,
  HrRole,
  HrUser,
  LeavePayload,
  LeaveRequest,
} from "@/types/hr";

const LOCAL_KEY = "santosohr_cloud_app_v1";

interface LocalStore {
  employees: Employee[];
  attendances: AttendanceRecord[];
  leaves: LeaveRequest[];
}

function readLocal(): LocalStore {
  if (typeof window === "undefined") {
    return {
      employees: SEED_EMPLOYEES,
      attendances: SEED_ATTENDANCES,
      leaves: SEED_LEAVES,
    };
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    if (raw) return JSON.parse(raw) as LocalStore;
  } catch {
    // ignore storage errors
  }
  return {
    employees: JSON.parse(JSON.stringify(SEED_EMPLOYEES)),
    attendances: JSON.parse(JSON.stringify(SEED_ATTENDANCES)),
    leaves: JSON.parse(JSON.stringify(SEED_LEAVES)),
  };
}

function writeLocal(store: LocalStore) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

export function resetLocalHrDemo(): LocalStore {
  const fresh: LocalStore = {
    employees: JSON.parse(JSON.stringify(SEED_EMPLOYEES)),
    attendances: JSON.parse(JSON.stringify(SEED_ATTENDANCES)),
    leaves: JSON.parse(JSON.stringify(SEED_LEAVES)),
  };
  writeLocal(fresh);
  return fresh;
}

function mapEmployee(r: Record<string, unknown>): Employee {
  const st = String(r.status);
  return {
    id: String(r.id),
    nip: String(r.nip),
    fullName: String(r.full_name),
    division: String(r.division),
    position: String(r.position),
    branch: String(r.branch ?? "Jakarta"),
    salary: Number(r.salary ?? 0),
    status: st === "Cuti" || st === "Nonaktif" ? st : "Aktif",
  };
}

function mapAttendance(r: Record<string, unknown>): AttendanceRecord {
  return {
    id: String(r.id),
    employeeName: String(r.employee_name),
    type: r.type === "Pulang" ? "Pulang" : "Masuk",
    location: String(r.location),
    status: String(r.status),
    createdAt: String(r.created_at ?? new Date().toISOString()),
  };
}

function mapLeave(r: Record<string, unknown>): LeaveRequest {
  const st = String(r.status);
  return {
    id: String(r.id),
    employeeName: String(r.employee_name),
    leaveType: String(r.leave_type),
    days: Number(r.days ?? 1),
    reason: String(r.reason),
    status:
      st === "Disetujui" || st === "Ditolak" ? st : "Pending",
    createdAt: String(r.created_at ?? new Date().toISOString()),
  };
}

export async function getCurrentHrUser(): Promise<HrUser | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .maybeSingle();

  const metaRole = session.user.user_metadata?.role;
  const role: HrRole =
    profile?.role === "hr_admin" || metaRole === "hr_admin"
      ? "hr_admin"
      : "staff";
  const fullName =
    profile?.full_name ||
    session.user.user_metadata?.full_name ||
    session.user.email?.split("@")[0] ||
    "Karyawan";

  return {
    id: session.user.id,
    fullName,
    email: session.user.email || "",
    role,
  };
}

export async function signInHr(email: string, password: string) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return getCurrentHrUser();
}

export async function signUpHr(
  fullName: string,
  email: string,
  password: string,
  role: HrRole
) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, role } },
  });
  if (error) throw error;
  if (!data.session) return { needsConfirmation: true, user: null };
  const user = await getCurrentHrUser();
  return { needsConfirmation: false, user };
}

export async function signOutHr() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function fetchHrData(): Promise<LocalStore> {
  if (!isSupabaseConfigured || !supabase) return readLocal();

  const [empRes, attRes, lvRes] = await Promise.all([
    supabase
      .from("employees")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("attendances")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(150),
    supabase
      .from("leave_requests")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  if (empRes.error) throw empRes.error;
  if (attRes.error) throw attRes.error;
  if (lvRes.error) throw lvRes.error;

  return {
    employees: (empRes.data || []).map((r) =>
      mapEmployee(r as Record<string, unknown>)
    ),
    attendances: (attRes.data || []).map((r) =>
      mapAttendance(r as Record<string, unknown>)
    ),
    leaves: (lvRes.data || []).map((r) =>
      mapLeave(r as Record<string, unknown>)
    ),
  };
}

export async function createEmployeeRecord(
  payload: EmployeePayload
): Promise<Employee> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocal();
    const created: Employee = {
      id: `e-${Date.now()}`,
      ...payload,
      nip: payload.nip.toUpperCase(),
    };
    store.employees.unshift(created);
    writeLocal(store);
    return created;
  }

  const { data, error } = await supabase
    .from("employees")
    .insert({
      nip: payload.nip.toUpperCase(),
      full_name: payload.fullName,
      division: payload.division,
      position: payload.position,
      branch: payload.branch,
      salary: payload.salary,
      status: payload.status,
    })
    .select()
    .single();
  if (error) throw error;
  return mapEmployee(data as Record<string, unknown>);
}

export async function updateEmployeeRecord(
  id: string,
  payload: EmployeePayload
): Promise<Employee> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocal();
    let updated: Employee | null = null;
    store.employees = store.employees.map((e) => {
      if (e.id === id) {
        updated = { ...e, ...payload, nip: payload.nip.toUpperCase() };
        return updated;
      }
      return e;
    });
    writeLocal(store);
    if (!updated) throw new Error("Karyawan tidak ditemukan.");
    return updated;
  }

  const { data, error } = await supabase
    .from("employees")
    .update({
      nip: payload.nip.toUpperCase(),
      full_name: payload.fullName,
      division: payload.division,
      position: payload.position,
      branch: payload.branch,
      salary: payload.salary,
      status: payload.status,
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return mapEmployee(data as Record<string, unknown>);
}

export async function deleteEmployeeRecord(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocal();
    store.employees = store.employees.filter((e) => e.id !== id);
    writeLocal(store);
    return;
  }
  const { error } = await supabase.from("employees").delete().eq("id", id);
  if (error) throw error;
}

export async function recordSmartAttendance(
  employeeName: string,
  type: "Masuk" | "Pulang",
  location: string
): Promise<AttendanceRecord> {
  const hr = new Date().getHours();
  const status =
    type === "Masuk" ? (hr >= 9 ? "Terlambat" : "Tepat Waktu") : "Selesai Shift";

  if (!isSupabaseConfigured || !supabase) {
    const store = readLocal();
    const rec: AttendanceRecord = {
      id: `a-${Date.now()}`,
      employeeName,
      type,
      location,
      status,
      createdAt: new Date().toISOString(),
    };
    store.attendances.unshift(rec);
    writeLocal(store);
    return rec;
  }

  const { data, error } = await supabase
    .from("attendances")
    .insert({
      employee_name: employeeName,
      type,
      location,
      status,
    })
    .select()
    .single();
  if (error) throw error;
  return mapAttendance(data as Record<string, unknown>);
}

export async function createLeaveRequest(
  payload: LeavePayload
): Promise<LeaveRequest> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocal();
    const created: LeaveRequest = {
      id: `lv-${Date.now()}`,
      ...payload,
      status: "Pending",
      createdAt: new Date().toISOString(),
    };
    store.leaves.unshift(created);
    writeLocal(store);
    return created;
  }

  const { data, error } = await supabase
    .from("leave_requests")
    .insert({
      employee_name: payload.employeeName,
      leave_type: payload.leaveType,
      days: payload.days,
      reason: payload.reason,
      status: "Pending",
    })
    .select()
    .single();
  if (error) throw error;
  return mapLeave(data as Record<string, unknown>);
}

export async function decideLeaveRequest(
  id: string,
  status: "Disetujui" | "Ditolak"
): Promise<LeaveRequest> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocal();
    let updated: LeaveRequest | null = null;
    store.leaves = store.leaves.map((l) => {
      if (l.id === id) {
        updated = { ...l, status };
        return updated;
      }
      return l;
    });
    writeLocal(store);
    if (!updated) throw new Error("Pengajuan cuti tidak ditemukan.");
    return updated;
  }

  const { data, error } = await supabase
    .from("leave_requests")
    .update({ status })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return mapLeave(data as Record<string, unknown>);
}
