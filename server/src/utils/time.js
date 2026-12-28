const { DateTime } = require('luxon');

const APP_ZONE = 'Asia/Dhaka';

function dhakaNow() {
  return DateTime.now().setZone(APP_ZONE);
}

function parseDhakaDateTime(value) {
  const parsed = typeof value === 'string' && value.length > 10
    ? DateTime.fromISO(value, { zone: APP_ZONE, setZone: true })
    : DateTime.fromISO(value, { zone: APP_ZONE });
  if (!parsed.isValid) throw new Error(`Invalid date/time: ${parsed.invalidReason}`);
  return parsed;
}

function toDhaka(value) {
  return DateTime.fromJSDate(value instanceof Date ? value : new Date(value)).setZone(APP_ZONE);
}

module.exports = { APP_ZONE, dhakaNow, parseDhakaDateTime, toDhaka };
