"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { LeavePayload } from "@/types/hr";

interface LeaveModalProps {
  defaultEmployee: string;
  onClose: () => void;
  onSubmit: (payload: LeavePayload) => Promise<void>;
}

export default function LeaveModal({
  defaultEmployee,
  onClose,
  onSubmit,
}: LeaveModalProps) {
  const [employeeName, setEmployeeName] = useState(defaultEmployee);
  const [leaveType, setLeaveType] = useState("Cuti Tahunan");
  const [days, setDays] = useState(2);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        employeeName: employeeName.trim(),
        leaveType,
        days: Number(days),
        reason: reason.trim(),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengirim pengajuan cuti."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Ajukan Cuti / Izin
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

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">
              Nama Karyawan
            </label>
            <input
              type="text"
              required
              value={employeeName}
              onChange={(e) => setEmployeeName(e.target.value)}
              className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Jenis
              </label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              >
                <option value="Cuti Tahunan">Cuti Tahunan</option>
                <option value="Sakit">Sakit</option>
                <option value="Izin Khusus">Izin Khusus</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Durasi (Hari)
              </label>
              <input
                type="number"
                min={1}
                max={14}
                required
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">
              Alasan Pengajuan
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Keperluan keluarga / istirahat medis..."
              className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
            />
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
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-orange-600 hover:bg-orange-500 text-white disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Mengirim..." : "Kirim Pengajuan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
