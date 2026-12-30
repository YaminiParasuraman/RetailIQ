import React, { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Search, Check, RefreshCw, AlertCircle } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { useToast } from '../ui/ToastProvider';

export default function CurrencySelector() {
  const {
    currencies,
    displayCurrency,
    currencyMeta,
    sourceCurrency,
    exchangeRate,
    rateTimestamp,
    isStale,
    loadingRates,
    rateError,
    setDisplayCurrency,
    refreshRates,
  } = useCurrency();
  const { showToast } = useToast();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    } else {
      setSearch('');
    }
  }, [open]);

  const filtered = currencies.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.code.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.symbol.toLowerCase().includes(q)
    );
  });

  const handleSelect = (code) => {
    if (code === displayCurrency) {
      setOpen(false);
      return;
    }
    const ok = setDisplayCurrency(code);
    if (ok) {
      showToast(`Display currency updated to ${code}`, 'success');
    }
    setOpen(false);
  };

  const formattedTime = rateTimestamp
    ? new Date(rateTimestamp).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Just now';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select display currency"
        className="flex items-center gap-1.5 bg-[#F7FAFB] border border-[#E2EAEE] hover:border-[#40C4D8]/60 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#183344] transition-colors cursor-pointer"
      >
        <Globe className="w-3.5 h-3.5 text-[#087E8B] shrink-0" />
        <span className="font-semibold">{currencyMeta.code}</span>
        <span className="text-[#647985]">({currencyMeta.symbol})</span>
        {loadingRates ? (
          <RefreshCw className="w-3 h-3 text-[#087E8B] animate-spin shrink-0" />
        ) : (
          <ChevronDown className={`w-3.5 h-3.5 text-[#647985] transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Currency options"
          className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl border border-[#E2EAEE] shadow-[0_12px_32px_rgba(18,48,68,0.14)] z-50 overflow-hidden"
        >
          {/* Search */}
          <div className="p-2.5 border-b border-[#E2EAEE] bg-[#F7FAFB]">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#647985] absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search currency (e.g. INR, Euro)..."
                aria-label="Search currencies"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#E2EAEE] rounded-lg text-[#183344] placeholder-[#91A1AA] focus:outline-none focus:border-[#40C4D8]"
              />
            </div>
          </div>

          {/* Currency List */}
          <div className="max-h-60 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#647985]">
                No matching currencies
              </div>
            ) : (
              filtered.map((c) => {
                const isSelected = c.code === displayCurrency;
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(c.code)}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#E6F5F6] text-[#087E8B] font-semibold'
                        : 'text-[#183344] hover:bg-[#E3F4F6]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base leading-none shrink-0">{c.flag}</span>
                      <div className="min-w-0">
                        <div className="truncate font-medium">{c.name}</div>
                        <div className="text-[11px] text-[#647985]">
                          {c.code} · {c.symbol}
                        </div>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#087E8B] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {/* Exchange Rate Info Footer */}
          <div className="px-3 py-2.5 bg-[#F2F8FA] border-t border-[#E2EAEE] text-[11px] text-[#647985] space-y-1">
            <div className="flex items-center justify-between">
              <span>Dataset: <strong className="text-[#183344]">{sourceCurrency}</strong></span>
              <span>Display: <strong className="text-[#087E8B]">{displayCurrency}</strong></span>
            </div>
            <div className="flex items-center justify-between">
              <span>
                1 {sourceCurrency} = {exchangeRate.toFixed(4)} {displayCurrency}
              </span>
              <button
                type="button"
                onClick={refreshRates}
                className="inline-flex items-center gap-1 text-[#087E8B] hover:underline cursor-pointer"
                title="Refresh exchange rates"
              >
                <RefreshCw className={`w-3 h-3 ${loadingRates ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
            <div className="text-[10px] text-[#91A1AA]">
              Last updated: {formattedTime}
            </div>
            {(isStale || rateError) && (
              <div className="flex items-center gap-1 text-[10px] text-amber-700 bg-amber-50 px-2 py-1 rounded">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{rateError || 'Using cached exchange rates.'}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
