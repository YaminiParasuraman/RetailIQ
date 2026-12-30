import React, { useState } from 'react';
import {
  Server,
  Database,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Globe,
  Sun,
  Calendar,
  RefreshCw,
  Trash2,
  Upload,
  Bot,
  Download,
  RotateCcw,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/ToastProvider';
import { useCurrency } from '../context/CurrencyContext';
import { datasetApi } from '../services/api';

export default function Settings({
  dataset,
  datasets = [],
  serverError,
  onSelectDataset,
  onRefreshDatasets,
}) {
  const { currencies, displayCurrency, setDisplayCurrency, sourceCurrency, exchangeRate } = useCurrency();
  const { showToast } = useToast();

  const [appearance, setAppearance] = useState(() => localStorage.getItem('retailiq_appearance') || 'light');
  const [defaultDateRange, setDefaultDateRange] = useState(
    () => localStorage.getItem('retailiq_default_date_range') || 'all'
  );

  const [healthChecking, setHealthChecking] = useState(false);
  const [healthOnline, setHealthOnline] = useState(!serverError);
  const [responseMs, setResponseMs] = useState(null);
  const [lastChecked, setLastChecked] = useState(null);

  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleAppearanceChange = (val) => {
    setAppearance(val);
    localStorage.setItem('retailiq_appearance', val);
    showToast(`Appearance preference saved (${val})`, 'success');
  };

  const handleDateRangeChange = (val) => {
    setDefaultDateRange(val);
    localStorage.setItem('retailiq_default_date_range', val);
    showToast('Default date range updated', 'success');
  };

  const handleRefreshHealth = async () => {
    setHealthChecking(true);
    const start = performance.now();
    try {
      await datasetApi.getAll();
      setResponseMs(Math.round(performance.now() - start));
      setHealthOnline(true);
      setLastChecked(new Date().toLocaleTimeString());
      showToast('System health check passed', 'success');
    } catch {
      setHealthOnline(false);
      setResponseMs(null);
      setLastChecked(new Date().toLocaleTimeString());
      showToast('Backend health check failed', 'error');
    } finally {
      setHealthChecking(false);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await datasetApi.upload(file);
      showToast(`Uploaded ${file.name}`, 'success');
      if (onRefreshDatasets) onRefreshDatasets();
    } catch {
      showToast('Failed to upload dataset', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await datasetApi.delete(deleteTarget.id);
      showToast(`Deleted ${deleteTarget.filename}`, 'success');
      if (onRefreshDatasets) onRefreshDatasets();
    } catch {
      showToast('Unable to delete dataset', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleExportWorkspace = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      preferences: { displayCurrency, appearance, defaultDateRange },
      active_dataset: dataset ? { id: dataset.id, filename: dataset.filename } : null,
      datasets_count: datasets.length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'retailiq-workspace-settings.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Workspace configuration exported', 'success');
  };

  const handleResetPreferences = () => {
    setDisplayCurrency('USD');
    setAppearance('light');
    setDefaultDateRange('all');
    localStorage.setItem('retailiq_appearance', 'light');
    localStorage.setItem('retailiq_default_date_range', 'all');
    setConfirmReset(false);
    showToast('Workspace preferences reset to defaults', 'success');
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Settings & Preferences"
        description="Manage your RetailIQ workspace, application preferences, datasets, and system configuration."
      />

      {/* 1. Workspace Preferences */}
      <ChartCard
        title="Workspace Preferences"
        subtitle="Personalize your currency, appearance, and default reporting period"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[#F7FAFB] border border-[#E2EAEE] space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#183344]">
              <Globe className="w-4 h-4 text-[#087E8B]" />
              <span>Display Currency</span>
            </label>
            <select
              value={displayCurrency}
              onChange={(e) => {
                setDisplayCurrency(e.target.value);
                showToast(`Display currency updated to ${e.target.value}`, 'success');
              }}
              aria-label="Workspace display currency"
              className="w-full px-3 py-2 rounded-xl border border-[#E2EAEE] bg-white text-xs font-medium text-[#183344] focus:outline-none focus:border-[#40C4D8]"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.code} – {c.name} ({c.symbol})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#647985]">
              Source: {sourceCurrency} · Rate: 1 {sourceCurrency} = {exchangeRate.toFixed(4)} {displayCurrency}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F7FAFB] border border-[#E2EAEE] space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#183344]">
              <Sun className="w-4 h-4 text-[#087E8B]" />
              <span>Appearance</span>
            </label>
            <select
              value={appearance}
              onChange={(e) => handleAppearanceChange(e.target.value)}
              aria-label="Workspace appearance"
              className="w-full px-3 py-2 rounded-xl border border-[#E2EAEE] bg-white text-xs font-medium text-[#183344] focus:outline-none focus:border-[#40C4D8]"
            >
              <option value="light">Light (Deep Ocean + Aqua)</option>
              <option value="dark">Dark</option>
              <option value="system">System Default</option>
            </select>
            <p className="text-[11px] text-[#647985]">Saved for your browser session.</p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F7FAFB] border border-[#E2EAEE] space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#183344]">
              <Calendar className="w-4 h-4 text-[#087E8B]" />
              <span>Default Date Range</span>
            </label>
            <select
              value={defaultDateRange}
              onChange={(e) => handleDateRangeChange(e.target.value)}
              aria-label="Default date range"
              className="w-full px-3 py-2 rounded-xl border border-[#E2EAEE] bg-white text-xs font-medium text-[#183344] focus:outline-none focus:border-[#40C4D8]"
            >
              <option value="all">All Time</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
            <p className="text-[11px] text-[#647985]">Applied as your default reporting window.</p>
          </div>
        </div>
      </ChartCard>

      {/* 2. Dataset Management */}
      <ChartCard
        title="Dataset Management"
        subtitle="Manage uploaded retail datasets and switch your active workspace data"
        action={
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#087E8B] hover:bg-[#123044] text-white text-xs font-semibold transition-colors cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload CSV'}</span>
            <input type="file" accept=".csv" onChange={handleUpload} className="hidden" disabled={uploading} />
          </label>
        }
      >
        {datasets.length === 0 ? (
          <p className="text-sm text-[#647985]">No datasets uploaded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {datasets.map((d) => {
              const isActive = dataset?.id === d.id;
              return (
                <div
                  key={d.id}
                  className="p-3.5 rounded-xl border border-[#E2EAEE] bg-[#F7FAFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileSpreadsheet className="w-5 h-5 text-[#087E8B] shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#183344] truncate">{d.filename}</span>
                        {isActive && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F5F6] text-[#087E8B]">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#647985]">
                        {Number(d.row_count || 0).toLocaleString()} records · {d.column_count || '—'} columns
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!isActive && onSelectDataset && (
                      <button
                        type="button"
                        onClick={() => onSelectDataset(d.id)}
                        className="px-3 py-1.5 rounded-lg border border-[#E2EAEE] bg-white hover:bg-[#E3F4F6] text-xs font-medium text-[#183344] cursor-pointer"
                      >
                        Set Active
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(d)}
                      className="p-1.5 rounded-lg text-[#D9534F] hover:bg-red-50 cursor-pointer"
                      title="Delete dataset"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ChartCard>

      {/* 3. System Health */}
      <ChartCard
        title="System Health"
        subtitle="Live FastAPI, database, and storage connectivity"
        action={
          <button
            type="button"
            onClick={handleRefreshHealth}
            disabled={healthChecking}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2EAEE] bg-[#F7FAFB] hover:bg-[#E3F4F6] text-xs font-medium text-[#183344] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#087E8B] ${healthChecking ? 'animate-spin' : ''}`} />
            <span>Refresh Status</span>
          </button>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#F7FAFB] border border-[#E2EAEE]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#647985]">
              <Server className="w-3.5 h-3.5" />
              <span>API Gateway</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              {healthOnline ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#087E8B]" />
                  <span className="text-sm font-semibold text-[#087E8B]">Healthy</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-[#D9534F]" />
                  <span className="text-sm font-semibold text-[#D9534F]">Unavailable</span>
                </>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F7FAFB] border border-[#E2EAEE]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#647985]">
              <Database className="w-3.5 h-3.5" />
              <span>Database &amp; Storage</span>
            </div>
            <div className="mt-2 text-sm font-semibold text-[#183344]">
              {datasets.length} dataset{datasets.length === 1 ? '' : 's'} stored
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F7FAFB] border border-[#E2EAEE]">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#647985]">Response Time</div>
            <div className="mt-2 text-sm font-semibold text-[#183344]">
              {responseMs !== null ? `${responseMs} ms` : 'Not checked'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F7FAFB] border border-[#E2EAEE]">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#647985]">Last Health Check</div>
            <div className="mt-2 text-sm font-semibold text-[#183344]">
              {lastChecked || 'Initial load'}
            </div>
          </div>
        </div>
      </ChartCard>

      {/* 4. AI Configuration & 5. Data & Workspace Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="AI Configuration"
          subtitle="RetailIQ Assistant & deterministic insights status"
        >
          <div className="space-y-3 text-xs text-[#647985]">
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F7FAFB] border border-[#E2EAEE]">
              <span className="flex items-center gap-2 font-medium text-[#183344]">
                <Bot className="w-4 h-4 text-[#087E8B]" />
                <span>AI Currency Mode</span>
              </span>
              <span className="font-semibold text-[#087E8B]">{displayCurrency}</span>
            </div>
            <p>
              AI Assistant and AI Insights automatically format financial answers using your selected display currency without exposing API keys or secrets.
            </p>
          </div>
        </ChartCard>

        <ChartCard
          title="Data & Workspace Management"
          subtitle="Export workspace configuration or reset local preferences"
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportWorkspace}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E2EAEE] bg-[#F7FAFB] hover:bg-[#E3F4F6] text-xs font-semibold text-[#183344] cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#087E8B]" />
              <span>Export Workspace Info</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-[#D9534F] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Preferences</span>
            </button>
          </div>
        </ChartCard>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Dataset"
        description={`Are you sure you want to delete "${deleteTarget?.filename}"? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Reset Workspace Preferences"
        description="This will reset your display currency to USD, appearance to Light, and default date range to All Time."
        confirmLabel="Reset"
        onConfirm={handleResetPreferences}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
