import React from 'react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

export default function Layout({ children, datasets = [], selectedDatasetId = null, onSelectDataset = () => {} }) {
  return (
    <div className="flex min-h-screen bg-navy-900 text-slate-100 font-sans selection:bg-indigo-500 selection:text-white">
      <Sidebar />
      <div className="flex flex-col flex-1">
        <Navbar 
          datasets={datasets}
          selectedDatasetId={selectedDatasetId}
          onSelectDataset={onSelectDataset}
        />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}

