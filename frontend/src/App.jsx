import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import Layout from './components/layout/Layout';
import AppRoutes from './routes/AppRoutes';
import { ToastProvider } from './components/ui/ToastProvider';
import { CurrencyProvider } from './context/CurrencyContext';
import { datasetApi, API_BASE_URL } from './services/api';

export default function App() {
  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState(null);
  const [dateRange, setDateRange] = useState('all');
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
      <CurrencyProvider activeDataset={activeDataset}>
        <Router>
        <Layout
          datasets={datasets}
          selectedDatasetId={selectedDatasetId}
          activeDataset={activeDataset}
          onSelectDataset={handleSelectDataset}
          dateRange={dateRange}
          onChangeDateRange={setDateRange}
        >
          {serverError && (
            <div className="mb-6 rounded-xl bg-[#E58A43]/10 border border-[#E58A43]/30 text-[#183344] text-xs sm:text-sm py-2.5 px-4 flex flex-wrap items-center justify-between gap-3">
              <span>
                Backend server not detected at <code className="font-mono font-semibold">{API_BASE_URL}</code>. Ensure the FastAPI service is running and <code className="font-mono font-semibold">VITE_API_BASE_URL</code> is configured.
              </span>
              <button
                type="button"
                onClick={loadDatasets}
                className="px-3 py-1 rounded-lg bg-[#087E8B] hover:bg-[#123044] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                Retry Connection
              </button>
            </div>
          )}
          <AppRoutes
            datasets={datasets}
            selectedDatasetId={selectedDatasetId}
            activeDataset={activeDataset}
            loading={loading}
            serverError={serverError}
            onSelectDataset={handleSelectDataset}
            onRefreshDatasets={loadDatasets}
          />
        </Layout>
        </Router>
      </CurrencyProvider>
    </ToastProvider>
  );
}
