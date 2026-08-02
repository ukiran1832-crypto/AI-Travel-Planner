import { Router } from 'express';
import { handleGenerateItinerary, handleSwapActivity, handleGeocode } from '../controllers/aiController.js';

const router = Router();

router.post('/generate-itinerary', handleGenerateItinerary);
router.post('/swap-activity', handleSwapActivity);
router.post('/geocode', handleGeocode);

export default router;
