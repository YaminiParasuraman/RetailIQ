import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Table, 
  ChevronLeft, 
  ChevronRight, 
  FileSpreadsheet,
  AlertCircle 
} from 'lucide-react';
import { datasetApi } from '../services/api';

export default function DataExplorerPage({ activeDataset }) {
  const [data, setData] = useState({ columns: [], rows: [], total_rows: 0 });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  useEffect(() => {
    if (activeDataset?.id) {
      loadPreview();
    }
  }, [activeDataset?.id]);

  const loadPreview = async () => {
    setLoading(true);
    try {
      const result = await datasetApi.getPreview(activeDataset.id, 150);
      setData(result);
    } catch (err) {
      console.error('Failed to load dataset preview:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!activeDataset) {
    return (
      <div className="text-center py-20 px-4">
        <Table className="w-12 h-12 text-slate-600 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-white">No Dataset Selected</h3>
        <p className="text-xs text-slate-400 mt-1">
          Upload or select a dataset to inspect its raw transaction records.
        </p>
      </div>
    );
  }

  // Filter rows based on search term
  const rowsList = Array.isArray(data?.rows) ? data.rows : [];
  const filteredRows = rowsList.filter((row) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return Object.values(row).some((val) =>
      String(val).toLowerCase().includes(term)
    );
  });

  const totalPages = Math.ceil(filteredRows.length / pageSize) || 1;
  const paginatedRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            Data Explorer
            <span className="text-xs font-normal text-slate-400">
              ({data.total_rows} total rows in <span className="text-indigo-400">{activeDataset.filename}</span>)
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect raw transactions, columns, and filter records.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search records..."
            className="w-full bg-slate-900 border border-slate-700 rounded-xl py-2 pl-9 pr-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>
      </div>

      {/* Table Card */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <div className="w-8 h-8 border-3 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
            <p className="text-xs text-slate-400">Loading dataset rows...</p>
          </div>
        ) : data.rows.length === 0 ? (
          <div className="py-20 text-center text-xs text-slate-500">
            No rows found in this dataset.
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-800/80 text-slate-300 uppercase tracking-wider text-[10px] border-b border-slate-700/60 sticky top-0">
                  <tr>
                    <th className="py-3 px-3 w-12 font-bold text-slate-400">#</th>
                    {data.columns.map((col, idx) => (
                      <th key={idx} className="py-3 px-3 font-semibold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {paginatedRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px]">
                        {(page - 1) * pageSize + rIdx + 1}
                      </td>
                      {data.columns.map((col, cIdx) => (
                        <td key={cIdx} className="py-2.5 px-3 truncate max-w-[220px]">
                          {String(row[col] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="p-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <div>
                Showing {(page - 1) * pageSize + 1} to{' '}
                {Math.min(page * pageSize, filteredRows.length)} of {filteredRows.length} filtered entries
              </div>
              <div className="flex items-center space-x-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800 text-slate-200 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-mono text-[11px] text-slate-300">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800 text-slate-200 transition-all"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

