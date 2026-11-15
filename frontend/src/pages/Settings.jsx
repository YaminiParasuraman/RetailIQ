import React from 'react';
import { 
  Settings as SettingsIcon, 
  Server, 
  Database, 
  Sparkles, 
  CheckCircle2, 
  XCircle, 
  FileSpreadsheet,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';

export default function Settings({ dataset, datasets = [], serverError }) {
  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="pb-2 border-b border-slate-800">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
          <SettingsIcon className="w-7 h-7 text-indigo-400" />
          Settings & System Status
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          System connectivity, API endpoints, database health, and AI engine status.
        </p>
      </div>

      {/* Connectivity & Service Status */}
      <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-6">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Server className="w-5 h-5 text-indigo-400" />
          Backend Service Status
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
            <span className="text-xs text-slate-400 font-semibold uppercase">API Gateway</span>
            <div className="flex items-center gap-2 mt-1">
              {!serverError ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span className="text-sm font-bold text-emerald-400">Online & Ready</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-rose-400" />
                  <span className="text-sm font-bold text-rose-400">Offline / Disconnected</span>
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">FastAPI @ http://127.0.0.1:8000</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
            <span className="text-xs text-slate-400 font-semibold uppercase">Database Layer</span>
            <div className="flex items-center gap-2 mt-1">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span className="text-sm font-bold text-white">SQLite Engine</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Stored in retailiq.db</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60">
            <span className="text-xs text-slate-400 font-semibold uppercase">AI Engine</span>
            <div className="flex items-center gap-2 mt-1">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <span className="text-sm font-bold text-white">Gemini / RAG</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">ChromaDB Vector Store</p>
          </div>
        </div>

        {/* Quick Links */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <a
            href="http://127.0.0.1:8000/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 transition-colors"
          >
            <span>Swagger API Docs</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>
          <a
            href="http://127.0.0.1:8000/api/health"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 transition-colors"
          >
            <span>Health Check JSON</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>
        </div>
      </div>

      {/* Dataset Storage Status */}
      <div className="p-6 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-indigo-400" />
          Active Workspace Data
        </h2>

        {dataset ? (
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <FileSpreadsheet className="w-8 h-8 text-indigo-400 shrink-0" />
              <div>
                <span className="text-sm font-bold text-white">{dataset.filename}</span>
                <p className="text-xs text-slate-400">
                  {dataset.row_count?.toLocaleString()} rows • {dataset.column_count} columns • ID: #{dataset.id}
                </p>
              </div>
            </div>
            <div className="text-xs bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-3 py-1.5 rounded-lg self-start sm:self-auto font-medium">
              Active Dataset Selected
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            No active dataset currently loaded in the session. Upload a CSV in the Datasets tab.
          </p>
        )}

        <p className="text-xs text-slate-500">
          Total datasets currently cached: <strong>{datasets.length}</strong>
        </p>
      </div>
    </div>
  );
}
