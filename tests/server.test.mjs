import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import webpush from 'web-push';
test('servidor push: origen, autenticación, persistencia y baja sin envíos reales',async()=>{
  const dataDir=await mkdtemp(path.join(os.tmpdir(),'ritmo-test-'));
  const keys=webpush.generateVAPIDKeys(),token='t'.repeat(64),origin='https://ritmo.example';
  const child=fork('server/index.mjs',[],{silent:true,env:{...process.env,PORT:'0',PUBLIC_ORIGIN:origin,PUSH_DATA_DIR:dataDir,VAPID_PUBLIC_KEY:keys.publicKey,VAPID_PRIVATE_KEY:keys.privateKey,VAPID_SUBJECT:'mailto:test@example.com',PUSH_ADMIN_TOKEN:token}});
  let errorText='';child.stderr.on('data',chunk=>errorText+=chunk);
  try {
    const [{port}]=await Promise.race([once(child,'message'),once(child,'exit').then(()=>{throw new Error(errorText);}),new Promise((_,reject)=>{const timer=setTimeout(()=>reject(new Error('El servidor no inició.')),10000);timer.unref();})]);
    const base=`http://127.0.0.1:${port}`;
    const config=await fetch(base+'/api/push/config');assert.equal(config.status,200);assert.equal((await config.json()).publicKey,keys.publicKey);assert.equal(config.headers.get('cache-control'),'no-store');
    const send=()=>fetch(base+'/api/push/send',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:'{}'});
    assert.equal((await fetch(base+'/api/push/send',{method:'POST',body:'{}'})).status,401);
    assert.deepEqual(await (await send()).json(),{delivered:0,failed:0});
    const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/testing',keys:{p256dh:'a'.repeat(87),auth:'b'.repeat(22)}};
    const post=(body,requestOrigin=origin)=>fetch(base+'/api/push/subscribe',{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal((await post(subscription,'https://evil.example')).status,403);
    assert.equal((await post({...subscription,endpoint:'https://127.0.0.1/private'})).status,400);
    assert.equal((await post(subscription)).status,201);
    assert.equal((await post(subscription)).status,201);
    assert.equal(JSON.parse(await readFile(path.join(dataDir,'subscriptions.json'),'utf8')).length,1);
    const removed=await fetch(base+'/api/push/subscribe',{method:'DELETE',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint})});assert.equal(removed.status,200);
    assert.deepEqual(JSON.parse(await readFile(path.join(dataDir,'subscriptions.json'),'utf8')),[]);
    assert.equal((await fetch(base+'/.env')).status,404);
  }finally{
    const stopped=once(child,'exit');child.kill();await stopped;await rm(dataDir,{recursive:true,force:true});
  }
});
