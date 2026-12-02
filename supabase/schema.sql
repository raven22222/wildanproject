-- ============================================================================
-- SantosoHR Cloud — PT Santoso Group
-- Supabase PostgreSQL Schema, RBAC Row Level Security (RLS) & Seed Data
-- Penyusun: Wildan Syukur Santoso (241011700250 — Sistem Informasi)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. TABEL PROFILES (Role-Based Access Control: hr_admin | staff)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'staff' check (role in ('hr_admin', 'staff')),
  created_at timestamptz not null default now()
);

-- 2. TABEL EMPLOYEES (Master Data Karyawan PT Santoso Group)
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  nip text not null unique,
  full_name text not null,
  division text not null,
  position text not null,
  branch text not null default 'Jakarta',
  salary integer not null default 0 check (salary >= 0),
  status text not null default 'Aktif' check (status in ('Aktif', 'Cuti', 'Nonaktif')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. TABEL ATTENDANCES (Log Absensi Cerdas Real-Time + Lokasi GPS)
create table if not exists public.attendances (
  id uuid primary key default gen_random_uuid(),
  employee_name text not null,
  type text not null check (type in ('Masuk', 'Pulang')),
  location text not null,
  status text not null default 'Tepat Waktu',
  created_at timestamptz not null default now()
);

-- 4. TABEL LEAVE_REQUESTS (Pengajuan Cuti & Persetujuan Digital)
create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_name text not null,
  leave_type text not null,
  days integer not null default 1 check (days >= 1),
  reason text not null,
  status text not null default 'Pending' check (status in ('Pending', 'Disetujui', 'Ditolak')),
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_employees_updated_at on public.employees;
create trigger trg_employees_updated_at
  before update on public.employees
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_role text;
  v_name text;
begin
  v_role := coalesce(new.raw_user_meta_data->>'role', 'staff');
  if v_role not in ('hr_admin', 'staff') then
    v_role := 'staff';
  end if;
  v_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));

  insert into public.profiles (id, full_name, email, role)
  values (new.id, v_name, new.email, v_role)
  on conflict (id) do update set full_name = excluded.full_name, role = excluded.role;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES — KEAMANAN LEVEL DATABASE
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.attendances enable row level security;
alter table public.leave_requests enable row level security;

create or replace function public.is_hr_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'hr_admin'
  );
$$;

-- Profiles
drop policy if exists "Auth can view profiles" on public.profiles;
create policy "Auth can view profiles"
  on public.profiles for select to authenticated using (true);

drop policy if exists "User updates own profile" on public.profiles;
create policy "User updates own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);

-- Employees (Read for all auth; Insert/Update/Delete ONLY HR Admin)
drop policy if exists "Auth can view employees" on public.employees;
create policy "Auth can view employees"
  on public.employees for select to authenticated using (true);

drop policy if exists "Only HR Admin inserts employees" on public.employees;
create policy "Only HR Admin inserts employees"
  on public.employees for insert to authenticated with check (public.is_hr_admin());

drop policy if exists "Only HR Admin updates employees" on public.employees;
create policy "Only HR Admin updates employees"
  on public.employees for update to authenticated using (public.is_hr_admin());

drop policy if exists "Only HR Admin deletes employees" on public.employees;
create policy "Only HR Admin deletes employees"
  on public.employees for delete to authenticated using (public.is_hr_admin());

-- Attendances (All auth can view & record attendance)
drop policy if exists "Auth can view attendances" on public.attendances;
create policy "Auth can view attendances"
  on public.attendances for select to authenticated using (true);

drop policy if exists "Auth can insert attendances" on public.attendances;
create policy "Auth can insert attendances"
  on public.attendances for insert to authenticated with check (true);

-- Leave Requests (All auth can view & submit; ONLY HR Admin can approve/reject)
drop policy if exists "Auth can view leaves" on public.leave_requests;
create policy "Auth can view leaves"
  on public.leave_requests for select to authenticated using (true);

drop policy if exists "Auth can submit leaves" on public.leave_requests;
create policy "Auth can submit leaves"
  on public.leave_requests for insert to authenticated with check (true);

drop policy if exists "Only HR Admin updates leaves" on public.leave_requests;
create policy "Only HR Admin updates leaves"
  on public.leave_requests for update to authenticated using (public.is_hr_admin());

-- ============================================================================
-- SEED DATA AWAL — PT SANTOSO GROUP
-- ============================================================================
insert into public.employees (nip, full_name, division, position, branch, salary, status)
values
  ('SG-2026-001', 'Wildan Syukur Santoso', 'HR & Umum',   'HR Manager',              'Jakarta',  12500000, 'Aktif'),
  ('SG-2026-002', 'Bagas Prakoso',         'IT & Sistem', 'Senior Cloud Engineer',   'Jakarta',  11800000, 'Aktif'),
  ('SG-2026-003', 'Sinta Dewi Lestari',    'Keuangan',    'Finance Analyst',         'Jakarta',   8500000, 'Aktif'),
  ('SG-2026-004', 'Rizky Ramadhan',        'Operasional', 'Koordinator Cabang',      'Surabaya',  7800000, 'Aktif'),
  ('SG-2026-005', 'Putri Ayu Wulandari',   'Marketing',   'Digital Marketing Lead',  'Bandung',   8200000, 'Aktif'),
  ('SG-2026-006', 'Fajar Nugroho',         'Operasional', 'Supervisor Logistik',     'Surabaya',  6900000, 'Cuti'),
  ('SG-2026-007', 'Nabila Khairunnisa',    'IT & Sistem', 'Frontend Developer',      'Jakarta',   9200000, 'Aktif')
on conflict (nip) do nothing;

insert into public.attendances (employee_name, type, location, status)
select * from (values
  ('Wildan Syukur Santoso', 'Masuk', 'Kantor Pusat Jakarta (-6.2088, 106.8456)', 'Tepat Waktu'),
  ('Bagas Prakoso',         'Masuk', 'Kantor Pusat Jakarta (-6.2088, 106.8456)', 'Tepat Waktu'),
  ('Rizky Ramadhan',        'Masuk', 'Cabang Surabaya (-7.2575, 112.7521)',      'Terlambat'),
  ('Putri Ayu Wulandari',   'Masuk', 'Cabang Bandung (-6.9175, 107.6191)',       'Tepat Waktu')
) as seed(employee_name, type, location, status)
where not exists (select 1 from public.attendances limit 1);

insert into public.leave_requests (employee_name, leave_type, days, reason, status)
select * from (values
  ('Fajar Nugroho',      'Cuti Tahunan', 3, 'Acara keluarga di luar kota', 'Disetujui'),
  ('Sinta Dewi Lestari', 'Sakit',        1, 'Demam dan perlu istirahat (surat dokter terlampir)', 'Pending'),
  ('Nabila Khairunnisa', 'Izin Khusus',  2, 'Urusan administrasi keluarga', 'Pending')
) as seed(employee_name, leave_type, days, reason, status)
where not exists (select 1 from public.leave_requests limit 1);
