const crypto = require('crypto');

// A secret key handed to whoever created a report or SOS. Only they can remove or change it later.
// (There are no user accounts, so this key stands in for "it's yours".)
const newToken = () => crypto.randomBytes(24).toString('base64url');

function sameToken(given, expected) {
  if (typeof given !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { newToken, sameToken };
