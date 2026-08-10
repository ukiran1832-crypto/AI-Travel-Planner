const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹', USD: '$', EUR: '€', AED: 'د.إ', GBP: '£', JPY: '¥', AUD: 'A$', CAD: 'C$',
  SGD: 'S$', SAR: '﷼', CHF: 'CHF', CNY: '¥', NZD: 'NZ$', HKD: 'HK$', KRW: '₩', THB: '฿',
  MYR: 'RM', BRL: 'R$', ZAR: 'R', MXN: '$', TRY: '₺', RUB: '₽', IDR: 'Rp', PHP: '₱',
  VND: '₫', EGP: 'E£', PKR: 'Rs', BDT: '৳', PLN: 'zł', SEK: 'kr', NOK: 'kr',
};

export function getCurrencySymbol(currencyCode: string, fallback = '$') {
  return CURRENCY_SYMBOLS[currencyCode?.toUpperCase()] || fallback;
}

export function formatCurrencyAmount(amount: number, currencyCode: string, symbol?: string) {
  const code = currencyCode?.toUpperCase() || 'USD';
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${symbol || getCurrencySymbol(code)}${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(rounded)}`;
}