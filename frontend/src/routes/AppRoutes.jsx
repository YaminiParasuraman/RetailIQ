import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from '../pages/Dashboard';
import DatasetsPage from '../pages/DatasetsPage';
import AiChatPage from '../pages/AiChatPage';
import AiInsightsPage from '../pages/AiInsightsPage';
import ForecastingPage from '../pages/ForecastingPage';
import MlStudioPage from '../pages/MlStudioPage';
import DataExplorerPage from '../pages/DataExplorerPage';
import SalesAnalytics from '../pages/SalesAnalytics';
import ProductAnalytics from '../pages/ProductAnalytics';
import CustomerAnalytics from '../pages/CustomerAnalytics';
import RegionalAnalytics from '../pages/RegionalAnalytics';
import ProfitOptimizer from '../pages/ProfitOptimizer';
import Reports from '../pages/Reports';
import Settings from '../pages/Settings';

export default function AppRoutes({
  datasets,
  selectedDatasetId,
  activeDataset,
  loading,
  serverError,
  onSelectDataset,
  onRefreshDatasets,
}) {
  return (
    <Routes>
      <Route path="/" element={<Dashboard dataset={activeDataset} loading={loading} />} />
      <Route
        path="/datasets"
        element={
          <DatasetsPage
            datasets={datasets}
            selectedDatasetId={selectedDatasetId}
            onSelectDataset={onSelectDataset}
            onRefreshDatasets={onRefreshDatasets}
            activeDataset={activeDataset}
          />
        }
      />
      <Route path="/ai-chat" element={<AiChatPage activeDataset={activeDataset} />} />
      <Route path="/insights" element={<AiInsightsPage dataset={activeDataset} loading={loading} />} />
      <Route path="/forecasting" element={<ForecastingPage dataset={activeDataset} loading={loading} />} />
      <Route path="/ml-studio" element={<MlStudioPage dataset={activeDataset} loading={loading} />} />
      <Route path="/explorer" element={<DataExplorerPage activeDataset={activeDataset} />} />
      <Route path="/sales" element={<SalesAnalytics dataset={activeDataset} loading={loading} />} />
      <Route path="/product" element={<ProductAnalytics dataset={activeDataset} loading={loading} />} />
      <Route path="/customer" element={<CustomerAnalytics dataset={activeDataset} loading={loading} />} />
      <Route path="/regional" element={<RegionalAnalytics dataset={activeDataset} loading={loading} />} />
      <Route path="/optimizer" element={<ProfitOptimizer dataset={activeDataset} loading={loading} />} />
      <Route path="/reports" element={<Reports dataset={activeDataset} loading={loading} />} />
      <Route
        path="/settings"
        element={<Settings dataset={activeDataset} datasets={datasets} serverError={serverError} />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
