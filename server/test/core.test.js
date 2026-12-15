const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const spaces = require('../spaces');
const { validateBooking, calculatePrice, overlaps, isTimeAvailable } = require('../rules');
const { loadBookings, saveBookings } = require('../storage');
const { server } = require('../server-http');
const base = { customerName: 'Команда Альфа', spaceId: 4, date: '2026-12-15', startHour: 10, hourCount: 2, peopleCount: 3, needsProjector: true };
const room = spaces[3];

test('Справочник: 6 помещений и параметры задания', () => {
  assert.deepEqual(spaces.map(s => [s.id,s.type,s.seatCount,s.pricePerHour]), [[1,'workplace',1,250],[2,'workplace',1,250],[3,'meeting',10,1200],[4,'meeting',4,600],[5,'meeting',6,900],[6,'office',8,1500]]);
});
test('Проверки имени, помещения, времени, мест и проектора по порядку', () => {
  assert.equal(validateBooking(base), null);
  assert.equal(validateBooking({ ...base, customerName: ' ', spaceId: 99 }), 'Укажите имя или название компании');
  assert.equal(validateBooking({ ...base, spaceId: 99, hourCount: 15 }), 'Нет такого пространства');
  assert.equal(validateBooking({ ...base, startHour: 20, hourCount: 3, peopleCount: 20 }), 'Бронь возможна с 9:00 до 21:00, от 1 до 12 часов');
  assert.equal(validateBooking({ ...base, spaceId: 1, peopleCount: 2 }), 'В помещении не хватит мест');
  assert.equal(validateBooking({ ...base, spaceId: 1, peopleCount: 1 }), 'Проектор есть только в переговорных');
  assert.equal(validateBooking({ ...base, needsProjector: undefined }), null);
});
test('Границы времени, вместимости, целые числа', () => {
  assert.equal(validateBooking({ ...base, startHour: 9, hourCount: 12, peopleCount: 4 }), null);
  assert.equal(validateBooking({ ...base, startHour: 20, hourCount: 1, peopleCount: 1 }), null);
  for (const change of [{startHour:8},{startHour:21},{startHour:9.5},{hourCount:0},{hourCount:13},{hourCount:1.5},{hourCount:'2'}]) assert.match(validateBooking({...base,...change}), /Бронь возможна/);
  for (const peopleCount of [0,5,1.5,'2']) assert.equal(validateBooking({...base,peopleCount}), 'В помещении не хватит мест');
});
test('Некорректные даты и флаг проектора', () => {
  for (const date of ['2026-02-30','2026-13-01','nope',undefined]) assert.equal(validateBooking({...base,date}), 'Укажите корректную дату');
  assert.equal(validateBooking({...base,needsProjector:'true'}), 'needsProjector должен быть true или false');
});
test('Цена трёх успешных запросов, все пороги скидок и воскресенье', () => {
  assert.equal(calculatePrice(room,base),1500);
  assert.equal(calculatePrice(room,{...base,startHour:12,hourCount:3,needsProjector:false}),1620);
  assert.equal(calculatePrice(spaces[2],{...base,date:'2026-12-19',hourCount:6}),7500);
  for (const [hourCount,expected] of [[1,600],[2,1200],[3,1620],[5,2700],[6,2880],[12,5760]]) assert.equal(calculatePrice(room,{...base,hourCount,needsProjector:false}),expected);
  assert.equal(calculatePrice(room,{...base,date:'2026-12-20'}),1800);
  assert.equal(calculatePrice(spaces[0],{...base,date:'2026-12-20',hourCount:3,needsProjector:false}),843.75);
});
test('Пересечение и равные границы, другая дата и помещение', () => {
  assert.equal(overlaps({...base,startHour:11},base),true);
  assert.equal(overlaps({...base,startHour:12},base),false);
  assert.equal(overlaps({...base,startHour:8},base),false);
  assert.equal(overlaps({...base,spaceId:3},base),false);
  assert.equal(overlaps({...base,date:'2026-12-16'},base),false);
  assert.equal(isTimeAvailable(base,[]),true);
  assert.equal(isTimeAvailable(base,[base]),false);
});
test('Хранилище: запись, повторное чтение и удаление; повреждённый JSON не затирается', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'booking-test-'));
  const file=path.join(dir,'data','bookings.json');
  try {
    assert.deepEqual(loadBookings(file),[]);
    saveBookings([{...base,id:1}],file);
    assert.deepEqual(loadBookings(file),[{...base,id:1}]);
    saveBookings([],file);
    assert.deepEqual(loadBookings(file),[]);
    fs.writeFileSync(file,'broken');
    assert.throws(()=>loadBookings(file),SyntaxError);
    assert.equal(fs.readFileSync(file,'utf8'),'broken');
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
test('HTTP: HTML, JSON, 405, 404 и статические файлы', async () => {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${server.address().port}`;
  try {
    let res=await fetch(url+'/');
    assert.equal(res.status,200); assert.equal(res.headers.get('content-type'),'text/html; charset=utf-8');
    const html=await res.text(); assert.match(html,/ТОЧКА СБОРКИ/); assert.match(html,/Маршруты API/); assert.match(html,/Справочник помещений/);
    res=await fetch(url+'/spaces'); assert.equal(res.status,200); assert.deepEqual(await res.json(),spaces);
    for (const method of ['POST','PUT','DELETE']) {
      res=await fetch(url+'/spaces',{method}); assert.equal(res.status,405); assert.deepEqual(await res.json(),{message:'Метод не поддерживается'});
    }
    res=await fetch(url+'/unknown'); assert.equal(res.status,404); assert.deepEqual(await res.json(),{message:'Маршрут не найден'});
    for (const asset of ['/styles.css','/script.js','/rules.html','/images/room-1.svg']) { res=await fetch(url+asset); assert.equal(res.status,200); await res.text(); }
  } finally { await new Promise(resolve=>server.close(resolve)); }
});
