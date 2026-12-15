const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// A disposable copy keeps the actual data/bookings.json untouched.
test('Express: все запросы задания и сохранение между перезапусками', async () => {
  const root = path.join(__dirname, '..');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'express-bookings-'));
  let server;
  try {
    for (const name of ['server.js','spaces.js','rules.js','storage.js','public','data']) fs.cpSync(path.join(root,name),path.join(dir,name),{recursive:true});
    fs.symlinkSync(path.join(root,'node_modules'),path.join(dir,'node_modules'),'junction');
    fs.writeFileSync(path.join(dir,'data','bookings.json'),'[]');
    fs.writeFileSync(path.join(dir,'.env'),'PORT=3000\nADMIN_KEY=local-demo-key\n');
    process.env.ADMIN_KEY='local-demo-key';
    const start=async()=>{
      delete require.cache[require.resolve(path.join(dir,'server.js'))];
      const app=require(path.join(dir,'server.js'));
      await new Promise(resolve=>{ server=app.listen(0,'127.0.0.1',resolve); });
    };
    await start();
    const call=async(method,route,body,key)=>{
      const headers={};
      if(body!==undefined) headers['Content-Type']='application/json';
      if(key!==undefined) headers['X-Admin-Key']=key;
      const res=await fetch(`http://127.0.0.1:${server.address().port}${route}`,{method,headers,body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body)});
      return {status:res.status,data:res.headers.get('content-type')?.includes('json')?await res.json():await res.text()};
    };
    const base={customerName:'Команда Альфа',spaceId:4,date:'2026-12-15',startHour:10,hourCount:2,peopleCount:3,needsProjector:true};
    const cases=[
      [base,201,1500,1],
      [{...base,startHour:11,peopleCount:2,needsProjector:false},409,'Это время уже занято'],
      [{...base,startHour:12,hourCount:3,peopleCount:2,needsProjector:false},201,1620,2],
      [{...base,spaceId:3,date:'2026-12-19',startHour:9,hourCount:6,peopleCount:8},201,7500,3],
      [{...base,spaceId:1,peopleCount:1},400,'Проектор есть только в переговорных'],
      [{...base,spaceId:6,peopleCount:9,needsProjector:false},400,'В помещении не хватит мест'],
      [{...base,startHour:20,hourCount:3},400,'Бронь возможна с 9:00 до 21:00, от 1 до 12 часов'],
      ['{"customerName":"Команда Альфа"',400,'Некорректный JSON']
    ];
    for (const [body,status,expected,id] of cases) {
      const res=await call('POST','/bookings',body);
      assert.equal(res.status,status);
      if (status===201) { assert.equal(res.data.totalPrice,expected); assert.equal(res.data.id,id); assert.equal(res.data.customerName,body.customerName); }
      else assert.equal(res.data.message,expected);
    }
    let res=await call('GET','/spaces?type=meeting&minSeats=5'); assert.equal(res.status,200); assert.deepEqual(res.data.map(s=>s.id),[3,5]);
    res=await call('GET','/unknown'); assert.deepEqual(res,{status:404,data:{message:'Маршрут не найден'}});
    res=await call('DELETE','/bookings/1'); assert.equal(res.status,403);
    res=await call('DELETE','/bookings/1',undefined,'wrong'); assert.equal(res.status,403);
    res=await call('DELETE','/bookings/1',undefined,'local-demo-key'); assert.equal(res.status,200);
    res=await call('DELETE','/bookings/1',undefined,'local-demo-key'); assert.equal(res.status,404);
    res=await call('GET','/'); assert.equal(res.status,200); assert.match(res.data,/Маршруты API/);
    res=await call('GET','/spaces'); assert.equal(res.data.length,6);
    res=await call('GET','/spaces/4'); assert.equal(res.data.id,4);
    res=await call('GET','/spaces/999'); assert.equal(res.status,404);
    await new Promise(resolve=>server.close(resolve)); server=null;
    await start();
    res=await call('GET','/bookings'); assert.equal(res.status,200); assert.deepEqual(res.data.map(b=>b.id),[2,3]);
    fs.writeFileSync(path.join(dir,'data','bookings.json'),'bad');
    res=await call('GET','/bookings'); assert.deepEqual(res,{status:500,data:{message:'Ошибка сервера'}});
  } finally {
    if(server) await new Promise(resolve=>server.close(resolve));
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
