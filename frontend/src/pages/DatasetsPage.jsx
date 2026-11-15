import React, { useState, useRef } from 'react';
import { 
  Upload, 
  FileSpreadsheet, 
  Trash2, 
  CheckCircle, 
  Layers, 
  FileText, 
  Plus, 
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { datasetApi } from '../services/api';

export default function DatasetsPage({ 
  datasets, 
  selectedDatasetId, 
  onSelectDataset, 
  onRefreshDatasets,
  activeDataset 
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [uploadSuccess, setUploadSuccess] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const result = await datasetApi.upload(file);
      setUploadSuccess(`Successfully uploaded "${result.filename}" with ${result.row_count} rows!`);
      await onRefreshDatasets();
      onSelectDataset(result.id);
    } catch (err) {
      setUploadError(err.response?.data?.detail || err.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this dataset?')) return;
    try {
      await datasetApi.delete(id);
      await onRefreshDatasets();
    } catch (err) {
      alert('Failed to delete dataset: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleLoadSample = async () => {
    setUploading(true);
    setUploadError(null);
    try {
      // Create sample file blob
      const sampleCsv = `Order_ID,Date,Product_Name,Category,Quantity,Unit_Price,Total_Sales,Region,Payment_Method
ORD-1001,2024-01-15,Wireless Noise-Canceling Headphones,Electronics,2,149.99,299.98,North America,Credit Card
ORD-1002,2024-01-16,Ergonomic Office Chair,Furniture,1,249.50,249.50,Europe,PayPal
ORD-1003,2024-01-17,Smart Fitness Watch,Electronics,3,89.00,267.00,Asia Pacific,Credit Card
ORD-1004,2024-01-18,Organic Cotton T-Shirt,Apparel,5,24.00,120.00,North America,Debit Card
ORD-1005,2024-01-20,Stainless Steel Water Bottle,Sports,4,18.50,74.00,Europe,Credit Card
ORD-1006,2024-01-22,4K Ultra HD Action Camera,Electronics,1,320.00,320.00,North America,Credit Card
ORD-1007,2024-01-25,Mechanical Gaming Keyboard,Electronics,2,110.00,220.00,Asia Pacific,PayPal
ORD-1008,2024-01-28,Running Shoes Pro,Apparel,2,130.00,260.00,North America,Credit Card
ORD-1009,2024-02-02,Ceramic Cookware Set,Home & Kitchen,1,189.99,189.99,Europe,Credit Card
ORD-1010,2024-02-05,Wireless Charging Pad,Electronics,4,29.99,119.96,Asia Pacific,Debit Card
ORD-1011,2024-02-08,Yoga Mat Premium Eco,Sports,3,35.00,105.00,North America,PayPal
ORD-1012,2024-02-12,Denim Slim-Fit Jeans,Apparel,2,55.00,110.00,Europe,Credit Card
ORD-1013,2024-02-15,Espresso Coffee Machine,Home & Kitchen,1,450.00,450.00,North America,Credit Card
ORD-1014,2024-02-18,Bluetooth Portable Speaker,Electronics,2,65.00,130.00,Asia Pacific,Debit Card
ORD-1015,2024-02-22,Leather Weekend Travel Bag,Apparel,1,175.00,175.00,Europe,PayPal
ORD-1016,2024-02-26,Air Fryer Digital 5.8Qt,Home & Kitchen,2,119.00,238.00,North America,Credit Card
ORD-1017,2024-03-01,Resistance Bands Set,Sports,6,15.00,90.00,Asia Pacific,Debit Card
ORD-1018,2024-03-05,Ultra-Wide Curved Monitor 34-inch,Electronics,1,580.00,580.00,North America,Credit Card
ORD-1019,2024-03-09,Waterproof Windbreaker Jacket,Apparel,2,85.00,170.00,Europe,Credit Card
ORD-1020,2024-03-14,Memory Foam Sleeping Pillow,Home & Kitchen,3,42.00,126.00,North America,Debit Card
ORD-1021,2024-03-18,Smart LED Desk Lamp,Furniture,2,49.99,99.98,Asia Pacific,PayPal
ORD-1022,2024-03-22,Trail Hiking Backpack 40L,Sports,1,95.00,95.00,Europe,Credit Card
ORD-1023,2024-03-27,True Wireless Earbuds,Electronics,3,75.00,225.00,North America,Credit Card
ORD-1024,2024-03-30,Wool Blend Winter Overcoat,Apparel,1,210.00,210.00,Europe,Credit Card
ORD-1025,2024-04-03,Robot Vacuum Cleaner,Home & Kitchen,1,399.00,399.00,North America,PayPal`;
      
      const file = new File([sampleCsv], 'sample_retail_sales.csv', { type: 'text/csv' });
      await handleFileUpload(file);
    } catch (err) {
      setUploadError(err.message || 'Failed to load sample dataset');
      setUploading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">
          Dataset Management & Upload
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Upload your retail transaction logs in CSV or Excel format to generate instant KPIs and vector embeddings.
        </p>
      </div>

      {/* Upload Drop Zone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="p-8 rounded-3xl border-2 border-dashed border-slate-700 bg-slate-900/50 hover:bg-slate-900/80 hover:border-indigo-500/50 transition-all flex flex-col items-center justify-center text-center group cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={(e) => handleFileUpload(e.target.files[0])}
          accept=".csv,.xlsx,.xls"
          className="hidden"
        />
        <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4 group-hover:scale-110 transition-transform">
          {uploading ? (
            <div className="w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <Upload className="w-7 h-7" />
          )}
        </div>
        <h3 className="text-base font-bold text-white mb-1">
          {uploading ? 'Processing Dataset...' : 'Click or drag and drop sales file'}
        </h3>
        <p className="text-xs text-slate-400 max-w-md mb-4">
          Supports CSV, XLSX, and XLS formats. Automatically detects revenue, order dates, categories, quantities, and products.
        </p>

        <div className="flex items-center space-x-3" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition-all disabled:opacity-50"
          >
            Browse Computer
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            disabled={uploading}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition-all disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Load Sample Dataset</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {uploadSuccess && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center space-x-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{uploadSuccess}</span>
        </div>
      )}
      {uploadError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Datasets Table */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
        <h3 className="text-base font-bold text-white mb-4">Uploaded Datasets ({datasets.length})</h3>
        {datasets.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No datasets uploaded yet. Upload a CSV or Excel file to get started.
          </p>
        ) : (
          <div className="divide-y divide-slate-800">
            {datasets.map((d) => {
              const isSelected = d.id === selectedDatasetId;
              return (
                <div
                  key={d.id}
                  onClick={() => onSelectDataset(d.id)}
                  className={`py-3.5 px-4 rounded-xl flex items-center justify-between cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-indigo-600/15 border border-indigo-500/30'
                      : 'hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center space-x-3.5">
                    <div className={`p-2 rounded-lg ${isSelected ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-800 text-slate-400'}`}>
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-semibold text-white">{d.filename}</span>
                        {isSelected && (
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 space-x-2 mt-0.5">
                        <span>{d.row_count?.toLocaleString()} rows</span>
                        <span>•</span>
                        <span>{d.column_count} columns</span>
                        <span>•</span>
                        <span>{(d.file_size_bytes / 1024).toFixed(1)} KB</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={(e) => handleDelete(d.id, e)}
                      title="Delete Dataset"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Column Schema & Role Detection View */}
      {activeDataset && (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Detected Schema & Column Intelligence
              </h3>
              <p className="text-xs text-slate-400">
                Automated role classification for <span className="text-indigo-400">{activeDataset.filename}</span>
              </p>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              {activeDataset.columns?.length || 0} columns detected
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeDataset.columns?.map((col, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/60 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-200 truncate">
                      {col.name}
                    </span>
                    {col.detected_role && (
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        {col.detected_role}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Type: {col.dtype}
                  </span>
                </div>
                <div className="mt-2 text-[10px] text-slate-500 flex justify-between border-t border-slate-700/40 pt-1.5">
                  <span>Unique: {col.unique_count}</span>
                  <span>Missing: {col.null_count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

