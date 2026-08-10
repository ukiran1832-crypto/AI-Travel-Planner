import { Router } from 'express';
import {
  handleGenerateItinerary,
  handleSwapActivity,
  handleGeocode,
  handleGetCurrencies,
  handleConvertCurrency,
} from '../controllers/aiController.js';

const router = Router();

router.post('/generate-itinerary', handleGenerateItinerary);
router.post('/swap-activity', handleSwapActivity);
router.get('/geocode', handleGeocode);
router.post('/geocode', handleGeocode);
router.get('/currencies', handleGetCurrencies);
router.post('/convert-currency', handleConvertCurrency);

export default router;

