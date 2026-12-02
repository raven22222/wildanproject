"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { Employee, EmployeePayload } from "@/types/hr";
import { BRANCHES, DIVISIONS } from "@/lib/seedData";

interface EmployeeModalProps {
  editing: Employee | null;
  onClose: () => void;
  onSave: (payload: EmployeePayload, editing: Employee | null) => Promise<void>;
}

export default function EmployeeModal({
  editing,
  onClose,
  onSave,
}: EmployeeModalProps) {
  const [nip, setNip] = useState(editing?.nip ?? "");
  const [fullName, setFullName] = useState(editing?.fullName ?? "");
  const [division, setDivision] = useState<string>(
    editing?.division ?? DIVISIONS[0]
  );
  const [position, setPosition] = useState(editing?.position ?? "");
  const [branch, setBranch] = useState<string>(editing?.branch ?? BRANCHES[0]);
  const [salary, setSalary] = useState<number>(editing?.salary ?? 6500000);
  const [status, setStatus] = useState<Employee["status"]>(
    editing?.status ?? "Aktif"
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          nip: nip.trim().toUpperCase(),
          fullName: fullName.trim(),
          division,
          position: position.trim(),
          branch,
          salary: Number(salary),
          status,
        },
        editing
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan data.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            {editing
              ? `Edit Karyawan (${editing.nip})`
              : "Tambah Karyawan Baru"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="rounded-lg px-3 py-2 text-xs bg-red-50 border border-red-200 text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                NIP
              </label>
              <input
                type="text"
                required
                value={nip}
                onChange={(e) => setNip(e.target.value.toUpperCase())}
                placeholder="SG-2026-008"
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ahmad Fauzi"
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Divisi
              </label>
              <select
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              >
                {DIVISIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Jabatan
              </label>
              <input
                type="text"
                required
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="Staff Operasional"
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Cabang
              </label>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Gaji Pokok (Rp)
              </label>
              <input
                type="number"
                min={0}
                required
                value={salary}
                onChange={(e) => setSalary(Number(e.target.value))}
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as Employee["status"])
                }
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              >
                <option value="Aktif">Aktif</option>
                <option value="Cuti">Cuti</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#4338ca] hover:bg-[#3730a3] text-white disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Menyimpan..." : "Simpan Karyawan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
