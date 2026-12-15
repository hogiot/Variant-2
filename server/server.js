require('dotenv').config({ path: require('node:path').join(__dirname, '.env') });
const express = require('express');
const path = require('node:path');
const spaces = require('./spaces');
const { validateBooking, calculatePrice, isTimeAvailable } = require('./rules');
const app = express();
const { loadBookings, saveBookings } = require('./storage');
// Слушатель finish регистрируется до парсера JSON, чтобы логировать и ошибки.
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});
app.use(express.json());
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.use(express.static(path.join(__dirname, 'public'), { index: false }));
app.get('/spaces', (req, res) => {
  const { type, minSeats } = req.query;
  let result = spaces;
  if (type !== undefined) result = result.filter(space => space.type === type);
  if (minSeats !== undefined) result = result.filter(space => space.seatCount >= Number(minSeats));
  res.json(result);
});
app.get('/spaces/:id', (req, res) => {
  const space = spaces.find(item => item.id === Number(req.params.id));
  if (!space) return res.status(404).json({ message: 'Нет такого пространства' });
  res.json(space);
});
app.post('/bookings', (req, res) => {
  const error = validateBooking(req.body);
  if (error) return res.status(400).json({ message: error });
  const bookings = loadBookings();
  if (!isTimeAvailable(req.body, bookings)) return res.status(409).json({ message: 'Это время уже занято' });
  const space = spaces.find(item => item.id === req.body.spaceId);
  const id = bookings.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const booking = {
    ...req.body,
    needsProjector: req.body.needsProjector ?? false,
    id,
    spaceName: space.name,
    totalPrice: calculatePrice(space, req.body)
  };
  bookings.push(booking);
  saveBookings(bookings);
  res.status(201).json(booking);
});
app.get('/bookings', (req, res) => res.json(loadBookings()));
function requireAdmin(req, res, next) {
  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey || req.get('X-Admin-Key') !== adminKey) {
    return res.status(403).json({ message: 'Нет доступа' });
  }
  next();
}
app.delete('/bookings/:id', requireAdmin, (req, res) => {
  const bookings = loadBookings();
  const index = bookings.findIndex(item => item.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ message: 'Бронь не найдена' });
  bookings.splice(index, 1);
  saveBookings(bookings);
  res.status(200).json({ message: 'Бронь отменена' });
});
app.use((req, res) => res.status(404).json({ message: 'Маршрут не найден' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Некорректный JSON' });
  }
  console.error(error);
  return res.status(500).json({ message: 'Ошибка сервера' });
});
if (require.main === module) app.listen(process.env.PORT, () => console.log(`Express: http://localhost:${process.env.PORT}`));
module.exports = app;
