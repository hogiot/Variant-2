const fs = require('node:fs');
const path = require('node:path');
const bookingFile = path.join(__dirname, 'data', 'bookings.json');

function loadBookings(file = bookingFile) {
  try {
    const bookings = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(bookings)) throw new Error('Файл броней должен содержать массив');
    return bookings;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}
function saveBookings(bookings, file = bookingFile) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(bookings, null, 2) + '\n', 'utf8');
  fs.renameSync(temporary, file);
}
module.exports = { loadBookings, saveBookings };
