// Small helpers for checking request input.

// Trimmed text, cut to a maximum length. Anything that isn't a string becomes ''.
function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function isCoordinate(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

module.exports = { cleanText, isCoordinate };
