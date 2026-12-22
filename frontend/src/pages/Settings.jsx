import React from 'react';
import {
  Server,
  Database,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import ChartCard from '../components/ui/ChartCard';

export default function Settings({ dataset, datasets = [], serverError }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & System Status"
        description="System connectivity, dataset storage, and workspace overview."
      />

      <ChartCard
        title="Backend Service Status"
        subtitle="Live FastAPI & database connectivity"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#F7F6F0] border border-[#E8EAE5]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7B837D]">
              <Server className="w-3.5 h-3.5" />
              <span>API Gateway</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              {!serverError ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#21845B]" />
                  <span className="text-sm font-semibold text-[#21845B]">Online & Ready</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-[#D9534F]" />
                  <span className="text-sm font-semibold text-[#D9534F]">Disconnected</span>
                </>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F6F0] border border-[#E8EAE5]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7B837D]">
              <Database className="w-3.5 h-3.5" />
              <span>Stored Datasets</span>
            </div>
            <div className="mt-2 text-sm font-semibold text-[#202923]">
              {datasets.length} dataset{datasets.length === 1 ? '' : 's'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F6F0] border border-[#E8EAE5]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7B837D]">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Active Dataset</span>
            </div>
            <div className="mt-2 text-sm font-semibold text-[#202923] truncate">
              {dataset ? dataset.filename : 'None selected'}
            </div>
          </div>
        </div>
      </ChartCard>
    </div>
  );
}
