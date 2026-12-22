import React, { useState, useRef } from 'react';
import {
  Upload,
  FileSpreadsheet,
  Trash2,
  CheckCircle2,
  Database,
  Loader2,
} from 'lucide-react';
import { datasetApi } from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/ToastProvider';

export default function DatasetsPage({
  datasets = [],
  selectedDatasetId,
  onSelectDataset,
  onRefreshDatasets,
}) {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const fileInputRef = useRef(null);
  const { addToast } = useToast();

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const result = await datasetApi.upload(file);
      addToast(`Uploaded "${result.filename}" (${result.row_count} rows)`, 'success');
      await onRefreshDatasets();
      onSelectDataset(result.id);
    } catch (err) {
      addToast(err.response?.data?.detail || err.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await datasetApi.delete(deleteTarget.id);
      addToast(`Deleted "${deleteTarget.filename}"`, 'success');
      await onRefreshDatasets();
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to delete dataset', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Dataset Management"
        description="Upload, organize, and select your retail sales datasets."
      />

      {/* Drag & Drop Upload Area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`bg-white rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
          dragActive
            ? 'border-[#21845B] bg-[#E6F1E9]/40'
            : 'border-[#E8EAE5] hover:border-[#21845B]/60'
        }`}
      >
        <div className="w-12 h-12 rounded-2xl bg-[#E6F1E9] text-[#21845B] flex items-center justify-center mx-auto mb-4">
          {uploading ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <Upload className="w-6 h-6" />
          )}
        </div>
        <h3 className="text-base font-semibold text-[#202923]">
          {uploading ? 'Uploading and analyzing dataset...' : 'Drag and drop your retail dataset'}
        </h3>
        <p className="mt-1 text-xs text-[#7B837D]">
          Supports CSV and Excel files (.csv, .xlsx, .xls)
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFileUpload(e.target.files[0]);
            }
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#21845B] hover:bg-[#1a6b49] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          <span>{uploading ? 'Processing...' : 'Browse Files'}</span>
        </button>
      </div>

      {/* Dataset List */}
      {datasets.length === 0 ? (
        <EmptyState
          icon={Database}
          title="No Datasets Uploaded Yet"
          description="Upload your first CSV or Excel sales file above to start analyzing revenue, products, and AI insights."
        />
      ) : (
        <ChartCard
          title="Uploaded Datasets"
          subtitle={`${datasets.length} dataset${datasets.length === 1 ? '' : 's'} available`}
        >
          <div className="divide-y divide-[#E8EAE5]">
            {datasets.map((d) => {
              const isSelected = d.id === selectedDatasetId;
              return (
                <div
                  key={d.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#21845B] text-white'
                          : 'bg-[#F7F6F0] text-[#21845B]'
                      }`}
                    >
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#202923] truncate">
                          {d.filename}
                        </span>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F1E9] text-[#21845B]">
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#7B837D] mt-0.5">
                        {Number(d.row_count || 0).toLocaleString()} rows
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isSelected && (
                      <button
                        onClick={() => onSelectDataset(d.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#F7F6F0] hover:bg-[#E6F1E9] text-[#202923] hover:text-[#173D32] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Select
                      </button>
                    )}
                    <button
                      onClick={() => setDeleteTarget(d)}
                      className="p-2 rounded-xl text-[#7B837D] hover:text-[#D9534F] hover:bg-[#D9534F]/10 transition-colors cursor-pointer"
                      aria-label={`Delete ${d.filename}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </ChartCard>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Dataset"
        message={`Are you sure you want to delete "${deleteTarget?.filename}"? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
