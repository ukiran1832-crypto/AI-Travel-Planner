import { GenerateTripRequest, Trip } from '../types/trip';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const generateTripItinerary = async (request: GenerateTripRequest): Promise<Trip> => {
  try {
    const response = await fetch(`${API_BASE_URL}/ai/generate-itinerary`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }

    const result = await response.json();
    return result.data;
  } catch (error) {
    console.warn('Backend API request failed or offline. Generating client fallback itinerary:', error);
    return generateLocalFallbackItinerary(request);
  }
};

export const swapActivityApi = async (destination: string, placeName: string, category: string) => {
  try {
    const response = await fetch(`${API_BASE_URL}/ai/swap-activity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination, placeName, category }),
    });

    if (!response.ok) throw new Error('Swap API failed');
    const result = await response.json();
    return result.data;
  } catch (error) {
    return {
      place_name: `Alternative Highlight in ${destination}`,
      description: `Discovered a hidden gem alternative with vibrant atmosphere.`,
      address: `Downtown ${destination}`,
      latitude: 48.8584,
      longitude: 2.2945,
      rating: 4.8,
      estimated_cost: 25,
      estimated_duration_mins: 90,
      category,
    };
  }
};

function generateLocalFallbackItinerary(request: GenerateTripRequest): Trip {
  const dest = request.destination || 'Tokyo, Japan';
  const start = new Date(request.startDate || Date.now());
  const end = new Date(request.endDate || Date.now() + 86400000 * 3);
  const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 3600 * 24)) + 1);

  const days = [];
  for (let i = 1; i <= totalDays; i++) {
    const currentDate = new Date(start);
    currentDate.setDate(currentDate.getDate() + (i - 1));
    const dateStr = currentDate.toISOString().split('T')[0];

    days.push({
      day_number: i,
      date: dateStr,
      title: `Day ${i}: Highlights of ${dest}`,
      summary: `Experience famous sights, historic heritage, and premier dining in ${dest}.`,
      activities: [
        {
          time_slot: 'Morning' as const,
          order_index: 1,
          place_name: `${dest} Cultural Quarter`,
          description: `Kick off your morning exploring historic architecture and bustling pedestrian avenues.`,
          address: `Central District, ${dest}`,
          latitude: 35.6762 + (i * 0.006),
          longitude: 139.6503 + (i * 0.006),
          rating: 4.9,
          estimated_cost: 25.00,
          estimated_duration_mins: 120,
          category: 'Sightseeing' as const,
        },
        {
          time_slot: 'Afternoon' as const,
          order_index: 2,
          place_name: `Local Specialty Dining & Marketplace`,
          description: `Sample traditional dishes, artisanal street snacks, and coffee in a charming quarter.`,
          address: `Market Lane, ${dest}`,
          latitude: 35.6812 + (i * 0.006),
          longitude: 139.6603 + (i * 0.006),
          rating: 4.7,
          estimated_cost: 35.00,
          estimated_duration_mins: 90,
          category: 'Dining' as const,
        },
        {
          time_slot: 'Evening' as const,
          order_index: 3,
          place_name: `Panoramic Sky Deck & Lounge`,
          description: `Unwind with stunning nocturnal city views and vibrant ambient music.`,
          address: `Tower View, ${dest}`,
          latitude: 35.6702 + (i * 0.006),
          longitude: 139.6453 + (i * 0.006),
          rating: 4.8,
          estimated_cost: 20.00,
          estimated_duration_mins: 90,
          category: 'Culture' as const,
        },
      ],
    });
  }

  return {
    title: `${totalDays}-Day Curated ${dest} Trip`,
    destination: dest,
    destination_lat: 35.6762,
    destination_lng: 139.6503,
    start_date: request.startDate,
    end_date: request.endDate,
    total_days: totalDays,
    companion: request.companion,
    budget_tier: request.budgetTier,
    interests: request.interests,
    total_estimated_cost: totalDays * 80,
    cover_image_url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&q=80&w=1200',
    status: 'planned',
    is_public: false,
    days,
  };
}
