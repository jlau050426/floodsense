const { AREA } = require('../data/seed');
const { SCENARIOS } = require('../data/scenarios');

const HOUR = 3600000;

// Builds the forecast the page shows, from the current simulator scenario and the latest reports.
function buildForecast({ scenario, since }, reports, now = Date.now()) {
  const s = SCENARIOS[scenario];
  const reading = (level, hoursFromNow) => ({ at: new Date(now + hoursFromNow * HOUR).toISOString(), level });

  return {
    area: AREA,
    scenario,
    updatedAt: new Date(now).toISOString(),
    level: s.level,
    label: s.label,
    title: s.title,
    message: s.message,
    steps: s.steps,
    expected: s.expected,
    floodZoneRadiusM: s.zoneRadiusM,
    river: {
      warningLevel: 3.5,
      dangerLevel: 4.0,
      readings: s.river.slice(0, 13).map((level, i) => reading(level, i - 12)),
      forecast: s.river.slice(12).map((level, i) => reading(level, i))
    },
    alerts: s.alerts.map(a => ({
      at: new Date(since - a.minutesAgo * 60000).toISOString(),
      message: a.message,
      level: a.level
    })),
    inputs: {
      sensors: 14,
      reportsLastHour: reports.filter(r => now - Date.parse(r.createdAt) <= HOUR).length,
      rainfallMmPerHour: s.rainfall,
      soilSaturationPct: s.soil
    }
  };
}

module.exports = { buildForecast };
