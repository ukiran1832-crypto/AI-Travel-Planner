import { Trip } from '../types/trip';
import { formatCurrencyAmount, getCurrencySymbol } from './currency';

export const formatTripForSharing = (trip: Trip) => {
  const currency = trip.currency || trip.budget_breakdown?.currency || 'USD';
  const currencySymbol = trip.budget_breakdown?.currency_symbol || getCurrencySymbol(currency);
  const travelers = trip.travelers_count || 1;
  const itinerary = trip.days?.map((day) => {
    const activities = day.activities.map((activity) =>
      `  - ${activity.time_slot}: ${activity.place_name} (${activity.category}) - ${formatCurrencyAmount(activity.estimated_cost, currency, currencySymbol)}${activity.address ? ` - ${activity.address}` : ''}`
    ).join('\n');
    return `Day ${day.day_number} - ${day.title}${day.date ? ` (${day.date})` : ''}\n${day.summary}\n${activities}`;
  }).join('\n\n') || 'Itinerary details are available in WanderAI.';

  return [
    `${trip.title} - WanderAI Travel Plan`,
    `Destination: ${trip.destination}`,
    `Dates: ${trip.start_date} to ${trip.end_date}`,
    `Duration: ${trip.total_days} days`,
    `Travelers: ${travelers} (${trip.companion})`,
    `Budget style: ${trip.budget_tier}`,
    `Estimated total budget: ${formatCurrencyAmount(trip.total_estimated_cost, currency, currencySymbol)}`,
    '',
    'Day-by-day itinerary:',
    itinerary,
  ].join('\n');
};

/**
 * Export trip details into a clean, formatted PDF document.
 */
export const exportTripToPdf = (trip: Trip) => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to export PDF');
    return;
  }

  const travelers = Math.max(1, trip.travelers_count || 1);
  const days = Math.max(1, trip.total_days || 1);
  const currencyCode = trip.currency || 'USD';
  const currencySymbol = trip.budget_breakdown?.currency_symbol || getCurrencySymbol(currencyCode);

  const bd = trip.budget_breakdown || {
    travel_to_destination: Math.round(trip.total_estimated_cost * 0.15),
    accommodation: Math.round(trip.total_estimated_cost * 0.37),
    food: Math.round(trip.total_estimated_cost * 0.22),
    local_transportation: Math.round(trip.total_estimated_cost * 0.10),
    transportation: Math.round(trip.total_estimated_cost * 0.12),
    activities: Math.round(trip.total_estimated_cost * 0.10),
    miscellaneous: Math.round(trip.total_estimated_cost * 0.06),
    total: trip.total_estimated_cost,
    per_traveler: Math.round(trip.total_estimated_cost / travelers),
    per_day: Math.round(trip.total_estimated_cost / days),
    per_traveler_per_day: Math.round(trip.total_estimated_cost / (travelers * days)),
  };

  const fmt = (num: number) => formatCurrencyAmount(num, currencyCode, currencySymbol);

  const content = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${trip.title} - WanderAI Travel Plan</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #111827; padding: 40px; line-height: 1.5; }
          .header { border-bottom: 2px solid #3b82f6; padding-bottom: 20px; margin-bottom: 25px; }
          .title { font-size: 28px; font-weight: bold; color: #1e3a8a; margin: 0; }
          .subtitle { font-size: 14px; color: #6b7280; margin-top: 5px; }
          .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 25px; background: #f3f4f6; padding: 15px; border-radius: 8px; }
          .meta-item label { font-size: 10px; text-transform: uppercase; color: #6b7280; font-weight: bold; display: block; }
          .meta-item span { font-size: 14px; font-weight: 600; color: #1f2937; }
          .budget-card { border: 2px solid #10b981; background: #f0fdf4; border-radius: 12px; padding: 20px; margin-bottom: 30px; page-break-inside: avoid; }
          .budget-header { font-size: 18px; font-weight: bold; color: #065f46; margin-top: 0; border-bottom: 1px solid #a7f3d0; padding-bottom: 8px; margin-bottom: 15px; }
          .budget-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 13px; }
          .budget-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dashed #cbd5e1; }
          .budget-total { font-size: 16px; font-weight: bold; color: #047857; margin-top: 10px; padding-top: 10px; border-top: 2px solid #10b981; }
          .day-card { border: 1px solid #e5e7eb; border-radius: 12px; margin-bottom: 25px; padding: 20px; page-break-inside: avoid; }
          .day-title { font-size: 18px; font-weight: bold; color: #2563eb; margin-top: 0; }
          .activity { border-left: 3px solid #3b82f6; padding-left: 15px; margin-bottom: 15px; }
          .activity-title { font-size: 15px; font-weight: bold; margin: 0; }
          .activity-desc { font-size: 13px; color: #4b5563; margin: 4px 0; }
          .activity-meta { font-size: 11px; color: #9ca3af; }
          .footer { text-align: center; margin-top: 50px; font-size: 12px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 15px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1 class="title">${trip.title}</h1>
          <p class="subtitle">Generated by WanderAI Concierge</p>
        </div>

        <div class="meta-grid">
          <div class="meta-item"><label>Starting Location</label><span>${trip.starting_location}</span></div>
          <div class="meta-item"><label>Destination</label><span>${trip.destination}</span></div>
          <div class="meta-item"><label>Dates</label><span>${trip.start_date} to ${trip.end_date}</span></div>
          <div class="meta-item"><label>Travelers</label><span>${travelers} (${trip.companion})</span></div>
          <div class="meta-item"><label>Display Currency</label><span>${currencyCode} (${currencySymbol})</span></div>
        </div>

        <div class="budget-card">
          <h3 class="budget-header">ESTIMATED TRIP BUDGET (${currencyCode})</h3>
          <div class="budget-grid">
            <div class="budget-row"><span>Travel to destination:</span> <strong>${fmt(bd.travel_to_destination)}</strong></div>
            <div class="budget-row"><span>Accommodation:</span> <strong>${fmt(bd.accommodation)}</strong></div>
            <div class="budget-row"><span>Food:</span> <strong>${fmt(bd.food)}</strong></div>
            <div class="budget-row"><span>Local transportation:</span> <strong>${fmt(bd.local_transportation)}</strong></div>
            <div class="budget-row"><span>Activities:</span> <strong>${fmt(bd.activities)}</strong></div>
            <div class="budget-row"><span>Miscellaneous:</span> <strong>${fmt(bd.miscellaneous)}</strong></div>
          </div>
          <div class="budget-total budget-row">
            <span>Estimated Total:</span> <span>${fmt(bd.total)}</span>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 12px; color: #047857; margin-top: 8px;">
            <span>Per Traveler: <strong>${fmt(bd.per_traveler)}</strong></span>
            <span>Per Day: <strong>${fmt(bd.per_day)}</strong></span>
            <span>Per Traveler / Day: <strong>${fmt(bd.per_traveler_per_day)}</strong></span>
          </div>
        </div>

        ${trip.days
          ?.map(
            (day) => `
          <div class="day-card">
            <h2 class="day-title">Day ${day.day_number}: ${day.title}</h2>
            <p style="font-size: 13px; color: #6b7280; margin-bottom: 15px;">${day.summary}</p>
            ${day.activities
              .map(
                (act) => `
              <div class="activity">
                <p class="activity-title">${act.time_slot}: ${act.place_name} <span style="font-weight: normal; color: #6b7280;">(${act.category})</span></p>
                <p class="activity-desc">${act.description}</p>
                <p class="activity-meta">📍 ${act.address || trip.destination} | ⏱️ ${act.estimated_duration_mins} mins | 💵 Est. ${fmt(act.estimated_cost)}</p>
              </div>
            `
              )
              .join('')}
          </div>
        `
          )
          .join('')}

        <div class="footer">
          <p>WanderAI Travel Planner • Have an amazing adventure!</p>
        </div>
      </body>
    </html>
  `;

  printWindow.document.write(content);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 500);
};

/**
 * Generate and download an iCalendar (.ics) file for calendar apps.
 */
export const exportTripToIcs = (trip: Trip) => {
  const currencyCode = trip.currency || 'USD';
  const currencySymbol = trip.budget_breakdown?.currency_symbol || getCurrencySymbol(currencyCode);
  let icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WanderAI//AI Travel Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  trip.days?.forEach((day) => {
    day.activities.forEach((act) => {
      const cleanDate = day.date.replace(/-/g, '');
      icsContent.push(
        'BEGIN:VEVENT',
        `SUMMARY:${act.place_name} (${trip.destination})`,
        `DESCRIPTION:${act.description} (Category: ${act.category}, Est Cost: ${formatCurrencyAmount(act.estimated_cost, currencyCode, currencySymbol)})`,
        `LOCATION:${act.address || trip.destination}`,
        `DTSTART;VALUE=DATE:${cleanDate}`,
        `DTEND;VALUE=DATE:${cleanDate}`,
        'STATUS:CONFIRMED',
        'END:VEVENT'
      );
    });
  });

  icsContent.push('END:VCALENDAR');

  const blob = new Blob([icsContent.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${trip.title.replace(/\s+/g, '_')}_itinerary.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
