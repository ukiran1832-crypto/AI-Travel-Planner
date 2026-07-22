import { Request, Response } from 'express';
import { generateItineraryWithGemini, swapActivityWithGemini, GenerateItineraryInput } from '../services/geminiService.js';

export const handleGenerateItinerary = async (req: Request, res: Response) => {
  try {
    const input: GenerateItineraryInput = req.body;

    if (!input.destination || !input.startDate || !input.endDate) {
      return res.status(400).json({
        error: 'Missing required parameters: destination, startDate, and endDate are required.',
      });
    }

    const itinerary = await generateItineraryWithGemini(input);
    return res.json({ success: true, data: itinerary });
  } catch (error: any) {
    console.error('Error in handleGenerateItinerary:', error);
    return res.status(500).json({ error: 'Failed to generate itinerary. Please try again.' });
  }
};

export const handleSwapActivity = async (req: Request, res: Response) => {
  try {
    const { destination, placeName, category } = req.body;
    if (!destination || !placeName) {
      return res.status(400).json({ error: 'Destination and placeName are required.' });
    }

    const replacement = await swapActivityWithGemini(destination, placeName, category || 'Sightseeing');
    return res.json({ success: true, data: replacement });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to swap activity.' });
  }
};
