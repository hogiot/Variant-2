const fs = require('node:fs');
const path = require('node:path');
const bookingFile = path.join(__dirname, 'data', 'bookings.json');

function loadBookings() {
  return JSON.parse(fs.readFileSync(bookingFile, 'utf8'));
}

function saveBookings(bookings) {
  fs.writeFileSync(bookingFile, JSON.stringify(bookings, null, 2), 'utf8');
}

module.exports = { loadBookings, saveBookings };
