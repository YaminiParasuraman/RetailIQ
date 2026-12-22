import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import DatasetsPage from './pages/DatasetsPage';
import AiChatPage from './pages/AiChatPage';
import DataExplorerPage from './pages/DataExplorerPage';
import { ToastProvider } from './components/ui/ToastProvider';
import { datasetApi } from './services/api';
import SalesAnalytics from './pages/SalesAnalytics';
import ProductAnalytics from './pages/ProductAnalytics';
import CustomerAnalytics from './pages/CustomerAnalytics';
import RegionalAnalytics from './pages/RegionalAnalytics';
import ProfitOptimizer from './pages/ProfitOptimizer';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

export default function App() {
  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState(null);
  const [activeDataset, setActiveDataset] = useState(null);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(false);

  const loadDatasets = async () => {
    try {
      setServerError(false);
      const list = await datasetApi.getAll();
      setDatasets(list);
      if (list.length > 0 && !selectedDatasetId) {
        setSelectedDatasetId(list[0].id);
      }
    } catch (err) {
      console.warn('Backend server may not be reachable:', err);
      setServerError(true);
    }
  };

  useEffect(() => {
    loadDatasets();
  }, []);

  useEffect(() => {
    if (selectedDatasetId) {
      loadActiveDataset(selectedDatasetId);
    }
  }, [selectedDatasetId]);

  const loadActiveDataset = async (id) => {
    setLoading(true);
    try {
      const data = await datasetApi.getById(id);
      setActiveDataset(data);
    } catch (err) {
      console.error('Failed to load active dataset details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDataset = (id) => {
    setSelectedDatasetId(id);
  };

  return (
    <ToastProvider>
      <Router>
        <Layout
          datasets={datasets}
          selectedDatasetId={selectedDatasetId}
          onSelectDataset={handleSelectDataset}
        >
          {serverError && (
            <div className="mb-6 rounded-xl bg-[#E58A43]/10 border border-[#E58A43]/30 text-[#202923] text-xs sm:text-sm py-2.5 px-4 flex items-center justify-between gap-3">
              <span>
                Backend server not detected at <code className="font-mono font-semibold">http://localhost:8000</code>. Start the FastAPI service to enable live analytics and AI features.
              </span>
            </div>
          )}
          <Routes>
            <Route path="/" element={<Dashboard dataset={activeDataset} loading={loading} />} />
            <Route path="/datasets" element={<DatasetsPage datasets={datasets} selectedDatasetId={selectedDatasetId} onSelectDataset={handleSelectDataset} onRefreshDatasets={loadDatasets} activeDataset={activeDataset} />} />
            <Route path="/ai-chat" element={<AiChatPage activeDataset={activeDataset} />} />
            <Route path="/explorer" element={<DataExplorerPage activeDataset={activeDataset} />} />
            <Route path="/sales" element={<SalesAnalytics dataset={activeDataset} loading={loading} />} />
            <Route path="/product" element={<ProductAnalytics dataset={activeDataset} loading={loading} />} />
            <Route path="/customer" element={<CustomerAnalytics dataset={activeDataset} loading={loading} />} />
            <Route path="/regional" element={<RegionalAnalytics dataset={activeDataset} loading={loading} />} />
            <Route path="/optimizer" element={<ProfitOptimizer dataset={activeDataset} loading={loading} />} />
            <Route path="/reports" element={<Reports dataset={activeDataset} loading={loading} />} />
            <Route path="/settings" element={<Settings dataset={activeDataset} datasets={datasets} serverError={serverError} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </Router>
    </ToastProvider>
  );
}
