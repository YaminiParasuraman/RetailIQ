import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-2xl border border-[#E2EAEE] shadow-xl max-w-md w-full p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                destructive ? 'bg-[#D9534F]/10 text-[#D9534F]' : 'bg-[#E6F5F6] text-[#087E8B]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-[#183344]">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            className="text-[#647985] hover:text-[#183344] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-3 text-sm text-[#647985] leading-relaxed">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-[#E2EAEE] text-sm font-medium text-[#183344] hover:bg-[#F7FAFB] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-sm font-medium text-white transition-colors cursor-pointer ${
              destructive
                ? 'bg-[#D9534F] hover:bg-[#c1423e]'
                : 'bg-[#087E8B] hover:bg-[#1a6b49]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
