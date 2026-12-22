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
      <div className="bg-white rounded-2xl border border-[#E8EAE5] shadow-xl max-w-md w-full p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                destructive ? 'bg-[#D9534F]/10 text-[#D9534F]' : 'bg-[#E6F1E9] text-[#21845B]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-[#202923]">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            className="text-[#7B837D] hover:text-[#202923] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-3 text-sm text-[#7B837D] leading-relaxed">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-[#E8EAE5] text-sm font-medium text-[#202923] hover:bg-[#F7F6F0] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-sm font-medium text-white transition-colors cursor-pointer ${
              destructive
                ? 'bg-[#D9534F] hover:bg-[#c1423e]'
                : 'bg-[#21845B] hover:bg-[#1a6b49]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
