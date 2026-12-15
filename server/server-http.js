const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const spaces = require('./spaces');

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

const publicDir = path.join(__dirname, 'public');
function sendFile(response, file, contentType) {
  fs.readFile(path.join(publicDir, file), (error, data) => {
    if (error) return sendJson(response, 500, { message: 'Ошибка сервера' });
    response.writeHead(200, { 'Content-Type': contentType });
    response.end(data);
  });
}
const server = http.createServer((request, response) => {
  const pathname = (request.url || '/').split('?')[0];
  if (pathname === '/spaces') {
    if (request.method === 'GET') return sendJson(response, 200, spaces);
    return sendJson(response, 405, { message: 'Метод не поддерживается' });
  }
  if (request.method === 'GET' && pathname === '/') {
    return sendFile(response, 'index.html', 'text/html; charset=utf-8');
  }
  if (request.method === 'GET' && /^\/images\/(open-space-a|open-space-b|meeting-maxi|meeting-mini|meeting-standard|team-office)\.jpg$/.test(pathname)) {
    return sendFile(response, pathname.slice(1), 'image/jpeg');
  }
  return sendJson(response, 404, { message: 'Маршрут не найден' });
});
const port = process.env.PORT;
server.listen(port, () => console.log(`HTTP: http://localhost:${port}`));
