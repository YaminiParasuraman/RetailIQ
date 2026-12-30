import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { currencyApi } from '../services/api';

export const SUPPORTED_CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$', flag: '🇺🇸', locale: 'en-US', decimals: 2 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', flag: '🇮🇳', locale: 'en-IN', decimals: 2 },
  { code: 'EUR', name: 'Euro', symbol: '€', flag: '🇪🇺', locale: 'de-DE', decimals: 2 },
  { code: 'GBP', name: 'British Pound', symbol: '£', flag: '🇬🇧', locale: 'en-GB', decimals: 2 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', flag: '🇦🇪', locale: 'en-AE', decimals: 2 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', flag: '🇨🇦', locale: 'en-CA', decimals: 2 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', flag: '🇦🇺', locale: 'en-AU', decimals: 2 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', flag: '🇯🇵', locale: 'ja-JP', decimals: 0 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', flag: '🇸🇬', locale: 'en-SG', decimals: 2 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', flag: '🇨🇭', locale: 'de-CH', decimals: 2 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', flag: '🇨🇳', locale: 'zh-CN', decimals: 2 },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼', flag: '🇸🇦', locale: 'en-SA', decimals: 2 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', flag: '🇲🇾', locale: 'ms-MY', decimals: 2 },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', flag: '🇳🇿', locale: 'en-NZ', decimals: 2 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', flag: '🇰🇷', locale: 'ko-KR', decimals: 0 },
];

const CURRENCY_MAP = Object.fromEntries(SUPPORTED_CURRENCIES.map((c) => [c.code, c]));

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children, activeDataset = null, userId = 'default_user' }) {
  const storageKey = `retailiq_currency_${userId}`;

  const [displayCurrency, setDisplayCurrencyState] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved && CURRENCY_MAP[saved] ? saved : 'USD';
    } catch {
      return 'USD';
    }
  });

  const [datasetCurrencies, setDatasetCurrencies] = useState({});
  const [rates, setRates] = useState({ USD: 1 });
  const [rateTimestamp, setRateTimestamp] = useState(null);
  const [isStale, setIsStale] = useState(false);
  const [loadingRates, setLoadingRates] = useState(false);
  const [rateError, setRateError] = useState('');

  const sourceCurrency = useMemo(() => {
    if (!activeDataset?.id) return 'USD';
    const override = datasetCurrencies[activeDataset.id];
    if (override && CURRENCY_MAP[override]) return override;
    try {
      const stored = localStorage.getItem(`retailiq_dataset_currency_${activeDataset.id}`);
      if (stored && CURRENCY_MAP[stored]) return stored;
    } catch {
      // ignore
    }
    const metaCurrency =
      activeDataset.source_currency || activeDataset.summary_metrics?.source_currency;
    if (metaCurrency && CURRENCY_MAP[metaCurrency]) return metaCurrency;
    return 'USD';
  }, [activeDataset, datasetCurrencies]);

  const setDatasetSourceCurrency = useCallback((datasetId, code) => {
    if (!datasetId || !CURRENCY_MAP[code]) return;
    setDatasetCurrencies((prev) => ({ ...prev, [datasetId]: code }));
    try {
      localStorage.setItem(`retailiq_dataset_currency_${datasetId}`, code);
    } catch {
      // ignore
    }
  }, []);

  const fetchRates = useCallback(async (base) => {
    setLoadingRates(true);
    setRateError('');
    try {
      const data = await currencyApi.getRates(base);
      setRates(data.rates || { [base]: 1 });
      setRateTimestamp(data.timestamp || new Date().toISOString());
      setIsStale(Boolean(data.stale));
      return true;
    } catch (err) {
      setRateError(err?.response?.data?.detail || 'Unable to fetch live exchange rates.');
      return false;
    } finally {
      setLoadingRates(false);
    }
  }, []);

  useEffect(() => {
    fetchRates(sourceCurrency);
  }, [sourceCurrency, fetchRates]);

  // Sync user's saved currency preference from backend on mount / userId change
  useEffect(() => {
    let active = true;
    currencyApi
      .getPreference(userId)
      .then((res) => {
        if (!active) return;
        const saved = res?.currency;
        if (saved && CURRENCY_MAP[saved]) {
          setDisplayCurrencyState(saved);
          try {
            localStorage.setItem(storageKey, saved);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // Offline / unauthenticated fallback: keep localStorage or USD default
      });
    return () => {
      active = false;
    };
  }, [userId, storageKey]);

  const setDisplayCurrency = useCallback(
    (code) => {
      if (!CURRENCY_MAP[code]) return false;
      setDisplayCurrencyState(code);
      try {
        localStorage.setItem(storageKey, code);
      } catch {
        // ignore
      }
      currencyApi.savePreference(userId, code).catch(() => {
        // Fallback to localStorage already saved
      });
      return true;
    },
    [storageKey, userId]
  );

  const exchangeRate = useMemo(() => {
    if (displayCurrency === sourceCurrency) return 1;
    const rate = rates?.[displayCurrency];
    return typeof rate === 'number' && rate > 0 ? rate : 1;
  }, [rates, sourceCurrency, displayCurrency]);

  const convert = useCallback(
    (amount) => {
      const num = Number(amount);
      if (Number.isNaN(num)) return 0;
      return num * exchangeRate;
    },
    [exchangeRate]
  );

  const formatCurrency = useCallback(
    (amount, options = {}) => {
      const { convertValue = true, maximumFractionDigits, minimumFractionDigits } = options;
      const num = Number(amount || 0);
      const val = convertValue ? num * exchangeRate : num;
      const meta = CURRENCY_MAP[displayCurrency] || CURRENCY_MAP.USD;
      const maxDec =
        maximumFractionDigits !== undefined ? maximumFractionDigits : meta.decimals;
      const minDec =
        minimumFractionDigits !== undefined ? minimumFractionDigits : meta.decimals;

      try {
        return new Intl.NumberFormat(meta.locale, {
          style: 'currency',
          currency: meta.code,
          maximumFractionDigits: maxDec,
          minimumFractionDigits: Math.min(minDec, maxDec),
        }).format(val);
      } catch {
        return `${meta.symbol}${val.toLocaleString(undefined, {
          maximumFractionDigits: maxDec,
          minimumFractionDigits: Math.min(minDec, maxDec),
        })}`;
      }
    },
    [displayCurrency, exchangeRate]
  );

  const currencyMeta = CURRENCY_MAP[displayCurrency] || CURRENCY_MAP.USD;

  return (
    <CurrencyContext.Provider
      value={{
        currencies: SUPPORTED_CURRENCIES,
        displayCurrency,
        currencyMeta,
        sourceCurrency,
        exchangeRate,
        rateTimestamp,
        isStale,
        loadingRates,
        rateError,
        setDisplayCurrency,
        setDatasetSourceCurrency,
        refreshRates: () => fetchRates(sourceCurrency),
        convert,
        formatCurrency,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return ctx;
}
