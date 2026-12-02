# SantosoHR Cloud — PT Santoso Group

Sistem Informasi Kepegawaian (HRIS) dan Absensi Cerdas Berbasis Cloud Computing (**Wildan Syukur Santoso — NIM 241011700250 — Sistem Informasi**).

## Fitur Utama
- **Absensi Cerdas Real-Time:** Jam digital live WIB, 1-klik **Absen Masuk / Pulang**, verifikasi lokasi GPS Kantor/Cabang/WFH, serta status otomatis (`Tepat Waktu` / `Terlambat`).
- **CRUD Data Karyawan + RBAC:** Tambah, cari, filter per divisi, edit, dan hapus data pegawai (gaji pokok & hapus terkunci khusus **HR Admin** di UI & PostgreSQL RLS).
- **Manajemen Pengajuan Cuti & Approval:** Form ajukan cuti/sakit/izin dengan persetujuan 1-klik (`Setujui` / `Tolak`) oleh HR Admin.
- **Laporan SDM & Payroll:** Rekap pegawai & estimasi payroll per divisi lengkap dengan Export CSV & Cetak PDF.

## Deploy Gratis ke Cloud (Supabase + GitHub + Vercel)
1. Buat project di [supabase.com](https://supabase.com) → jalankan `supabase/schema.sql` di **SQL Editor**.
2. Di Supabase **Authentication → Sign In / Providers**: pastikan **`Allow new users to sign up` = ON**, **`Email → Enable Email provider` = ON**, dan **`Confirm email` = OFF** → Save.
3. Upload isi folder `santosohr-cloud` ke repository GitHub → Import ke [vercel.com](https://vercel.com) → masukkan `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` → Deploy!
