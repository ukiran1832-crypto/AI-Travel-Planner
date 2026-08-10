import { Request, Response } from 'express';
import { generateItineraryWithGemini, swapActivityWithGemini, GenerateItineraryInput } from '../services/geminiService.js';
import { geocode } from '../services/geocodingService.js';
import { SUPPORTED_CURRENCIES, getRateForCurrency, formatCurrencyAmount } from '../services/currencyService.js';

export const handleGenerateItinerary = async (req: Request, res: Response) => {
  try {
    const input: GenerateItineraryInput = req.body;

    if (!input.startingLocation?.trim() || !input.destination?.trim() || !input.startDate || !input.endDate || !input.companion || !input.budgetTier || !Array.isArray(input.interests)) {
      return res.status(400).json({
        error: 'Missing required parameters: startingLocation, destination, startDate, and endDate are required.',
      });
    }

    if (typeof input.travelersCount === 'number' && (isNaN(input.travelersCount) || input.travelersCount < 1)) {
      return res.status(400).json({
        error: 'Travelers count must be a positive integer greater than or equal to 1.',
      });
    }

    const itinerary = await generateItineraryWithGemini(input);
    return res.json({ success: true, data: itinerary });
  } catch (error: any) {
    console.error('Error in handleGenerateItinerary:', error);
    return res.status(422).json({ error: error instanceof Error ? error.message : 'Failed to generate itinerary. Please try again.' });
  }
};

export const handleGeocode = async (req: Request, res: Response) => {
  const query =
    (typeof req.query?.query === 'string' ? req.query.query : '') ||
    (typeof req.body?.query === 'string' ? req.body.query : '');
  const destination =
    (typeof req.query?.destination === 'string' ? req.query.destination : undefined) ||
    (typeof req.body?.destination === 'string' ? req.body.destination : undefined);

  const cleanQuery = query.trim();
  const cleanDestination = destination?.trim() || undefined;

  if (!cleanQuery) return res.status(400).json({ error: 'A location query is required.' });

  try {
    const destCoords = cleanDestination ? await geocode(cleanDestination, cleanDestination) : null;
    const result = await geocode(cleanQuery, cleanDestination, destCoords);

    if (!result) {
      return res.json({
        success: true,
        data: {
          latitude: null,
          longitude: null,
          displayName: null,
          found: false,
        },
      });
    }

    return res.json({
      success: true,
      data: {
        latitude: result.latitude,
        longitude: result.longitude,
        displayName: result.address || cleanQuery,
        address: result.address || cleanQuery,
        city: result.city,
        country: result.country,
        found: true,
      },
    });
  } catch {
    return res.status(502).json({ error: 'Location search is currently unavailable.' });
  }
};

export const handleSwapActivity = async (req: Request, res: Response) => {
  try {
    const { destination, placeName, category, excludedPlaceNames, currency, budgetTier } = req.body;
    if (!destination || !placeName) {
      return res.status(400).json({ error: 'Destination and placeName are required.' });
    }

    const replacement = await swapActivityWithGemini(destination, placeName, category || 'Sightseeing', Array.isArray(excludedPlaceNames) ? excludedPlaceNames : [], currency || 'USD', budgetTier || 'moderate');
    return res.json({ success: true, data: replacement });
  } catch (error) {
    return res.status(422).json({ error: error instanceof Error ? error.message : 'Failed to swap activity.' });
  }
};

export const handleGetCurrencies = async (_req: Request, res: Response) => {
  return res.json({ success: true, data: SUPPORTED_CURRENCIES });
};

export const handleConvertCurrency = async (req: Request, res: Response) => {
  try {
    const { fromAmount, fromCurrency, toCurrency } = req.body;
    const amount = typeof fromAmount === 'number' && !isNaN(fromAmount) ? fromAmount : 0;
    const fromCode = typeof fromCurrency === 'string' ? fromCurrency : 'USD';
    const toCode = typeof toCurrency === 'string' ? toCurrency : 'USD';

    const { rate: fromRate } = await getRateForCurrency(fromCode);
    const { rate: toRate, symbol: toSymbol, code: cleanToCode } = await getRateForCurrency(toCode);

    // Convert from source currency to USD, then to target currency
    const amountUsd = fromRate > 0 ? amount / fromRate : amount;
    const convertedAmount = Math.round(amountUsd * toRate);

    return res.json({
      success: true,
      data: {
        convertedAmount,
        currency: cleanToCode,
        symbol: toSymbol,
        formatted: formatCurrencyAmount(convertedAmount, cleanToCode, toSymbol),
      },
    });
  } catch {
    return res.status(502).json({ error: 'Currency conversion is currently unavailable.' });
  }
};

