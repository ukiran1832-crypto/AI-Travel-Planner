import { Request, Response } from 'express';
import { generateItineraryWithGemini, swapActivityWithGemini, GenerateItineraryInput } from '../services/geminiService.js';
import { geocode } from '../services/geocodingService.js';

export const handleGenerateItinerary = async (req: Request, res: Response) => {
  try {
    const input: GenerateItineraryInput = req.body;

    if (!input.destination?.trim() || !input.startDate || !input.endDate || !input.companion || !input.budgetTier || !Array.isArray(input.interests)) {
      return res.status(400).json({
        error: 'Missing required parameters: destination, startDate, and endDate are required.',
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
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  const destination = typeof req.body?.destination === 'string' ? req.body.destination.trim() : undefined;
  if (!query) return res.status(400).json({ error: 'A location query is required.' });
  try {
    const destCoords = destination ? await geocode(destination, destination) : null;
    const result = await geocode(query, destination, destCoords);
    if (!result) return res.status(404).json({ error: 'Location not found. Use a more specific address.' });
    return res.json({ success: true, data: result });
  } catch {
    return res.status(502).json({ error: 'Location search is currently unavailable.' });
  }
};

export const handleSwapActivity = async (req: Request, res: Response) => {
  try {
    const { destination, placeName, category, excludedPlaceNames } = req.body;
    if (!destination || !placeName) {
      return res.status(400).json({ error: 'Destination and placeName are required.' });
    }

    const replacement = await swapActivityWithGemini(destination, placeName, category || 'Sightseeing', Array.isArray(excludedPlaceNames) ? excludedPlaceNames : []);
    return res.json({ success: true, data: replacement });
  } catch (error) {
    return res.status(422).json({ error: error instanceof Error ? error.message : 'Failed to swap activity.' });
  }
};
