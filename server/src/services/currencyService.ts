import dotenv from 'dotenv';

dotenv.config();

export interface CurrencyDetails {
  code: string;
  name: string;
  symbol: string;
}

export const SUPPORTED_CURRENCIES: CurrencyDetails[] = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$' },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
  { code: 'MXN', name: 'Mexican Peso', symbol: '$' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫' },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: 'Rs' },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳' },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł' },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr' },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr' },
];

const FALLBACK_RATES_USD: Record<string, number> = {
  USD: 1.0,
  INR: 83.5,
  EUR: 0.92,
  AED: 3.67,
  GBP: 0.78,
  JPY: 155.0,
  AUD: 1.50,
  CAD: 1.36,
  SGD: 1.35,
  SAR: 3.75,
  CHF: 0.90,
  CNY: 7.24,
  NZD: 1.63,
  HKD: 7.81,
  KRW: 1380.0,
  THB: 36.5,
  MYR: 4.70,
  BRL: 5.40,
  ZAR: 18.2,
  MXN: 18.0,
  TRY: 32.5,
  RUB: 89.0,
  IDR: 16200.0,
  PHP: 58.5,
  VND: 25400.0,
  EGP: 47.5,
  PKR: 278.0,
  BDT: 117.0,
  PLN: 3.95,
  SEK: 10.5,
  NOK: 10.6,
};

let cachedRates: Record<string, number> | null = null;
let lastFetchTimestamp = 0;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Fetch latest exchange rates with 1-hour caching and fallback handling.
 */
export async function getExchangeRatesUsd(): Promise<Record<string, number>> {
  const now = Date.now();
  if (cachedRates && now - lastFetchTimestamp < CACHE_TTL_MS) {
    return cachedRates;
  }

  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD', {
      headers: { Accept: 'application/json' },
    });

    if (response.ok) {
      const data = (await response.json()) as { rates?: Record<string, number> };
      if (data?.rates && typeof data.rates.INR === 'number') {
        cachedRates = { ...FALLBACK_RATES_USD, ...data.rates };
        lastFetchTimestamp = now;
        console.log('[Currency Service] Live exchange rates successfully fetched.');
        return cachedRates;
      }
    }
  } catch (err) {
    console.warn('[Currency Service] Exchange rate API failed or timed out. Using fallback rates.', err);
  }

  return FALLBACK_RATES_USD;
}

/**
 * Gets exchange rate for a given currency code relative to USD.
 */
export async function getRateForCurrency(currencyCode: string): Promise<{ rate: number; symbol: string; code: string }> {
  const upperCode = (currencyCode || 'USD').trim().toUpperCase();
  const rates = await getExchangeRatesUsd();
  const found = SUPPORTED_CURRENCIES.find((c) => c.code === upperCode);
  const symbol = found?.symbol || upperCode;
  const rate = rates[upperCode] || FALLBACK_RATES_USD[upperCode] || 1.0;

  return { rate, symbol, code: found?.code || upperCode };
}

/**
 * Formats a currency number properly with commas/decimals and symbol.
 */
export function formatCurrencyAmount(amount: number, currencyCode: string, symbol?: string): string {
  const upperCode = (currencyCode || 'USD').trim().toUpperCase();
  const activeSymbol = symbol || SUPPORTED_CURRENCIES.find((c) => c.code === upperCode)?.symbol || upperCode;
  
  // For JPY, KRW, VND, IDR (zero-decimal currencies)
  const noDecimal = ['JPY', 'KRW', 'VND', 'IDR', 'CLP'].includes(upperCode);
  const rounded = noDecimal ? Math.round(amount) : Math.round(amount * 100) / 100;
  
  try {
    const formattedNum = new Intl.NumberFormat('en-US', {
      maximumFractionDigits: noDecimal ? 0 : 0, // Keep clean whole integer amounts for budgets
    }).format(rounded);
    return `${activeSymbol}${formattedNum}`;
  } catch {
    return `${activeSymbol}${Math.round(amount).toLocaleString()}`;
  }
}
