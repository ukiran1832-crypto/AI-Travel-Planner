import { Router } from 'express';
import { handleGenerateItinerary, handleSwapActivity } from '../controllers/aiController.js';

const router = Router();

router.post('/generate-itinerary', handleGenerateItinerary);
router.post('/swap-activity', handleSwapActivity);

export default router;
