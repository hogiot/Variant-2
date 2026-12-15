const spaces = require('./spaces');

function validateBooking(data) {
  const { customerName, spaceId, date, startHour, hourCount, peopleCount, needsProjector } = data || {};
  if (typeof customerName !== 'string' || customerName.trim().length < 2) {
    return 'Укажите имя или название компании';
  }
  const space = spaces.find(item => item.id === spaceId);
  if (!space) return 'Нет такого пространства';
  if (!Number.isInteger(hourCount) || hourCount < 1 || hourCount > 12 ||
      !Number.isInteger(startHour) || startHour < 9 || startHour > 20 || startHour + hourCount > 21) {
    return 'Бронь возможна с 9:00 до 21:00, от 1 до 12 часов';
  }
  if (!Number.isInteger(peopleCount) || peopleCount < 1 || peopleCount > space.seatCount) {
    return 'В помещении не хватит мест';
  }
  if (needsProjector === true && space.type !== 'meeting') return 'Проектор есть только в переговорных';
  // Дополнительная проверка: некорректная дата не должна попасть в файл.
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Укажите корректную дату';
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return 'Укажите корректную дату';
  if (needsProjector !== undefined && typeof needsProjector !== 'boolean') return 'needsProjector должен быть true или false';
  return null;
}
function calculatePrice(space, booking) {
  const { date, hourCount, needsProjector } = booking;
  const discount = hourCount >= 6 ? 20 : hourCount >= 3 ? 10 : 0;
  let total = space.pricePerHour * hourCount * (100 - discount) / 100;
  const day = new Date(date).getUTCDay();
  if (day === 0 || day === 6) total = total * 125 / 100;
  if (needsProjector === true) total += 300;
  return Math.round(total * 100) / 100;
}
// Интервалы [startHour, endHour) не пересекаются при равных границах.
function overlaps(booking, existing) {
  return booking.spaceId === existing.spaceId && booking.date === existing.date &&
    booking.startHour < existing.startHour + existing.hourCount &&
    existing.startHour < booking.startHour + booking.hourCount;
}
function isTimeAvailable(booking, bookings) {
  return !bookings.some(existing => overlaps(booking, existing));
}
module.exports = { validateBooking, calculatePrice, overlaps, isTimeAvailable };
