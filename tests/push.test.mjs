import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateSubscription,dispatch} from '../server/push.mjs';
const sub={endpoint:'https://fcm.googleapis.com/fcm/send/example',keys:{p256dh:'a'.repeat(87),auth:'b'.repeat(22)}};
test('valida proveedor y claves; bloquea endpoints privados y arbitrarios',()=>{
  assert.equal(validateSubscription(sub).endpoint,sub.endpoint);
  for(const endpoint of ['http://fcm.googleapis.com/x','https://127.0.0.1/x','https://example.com/x','https://fcm.googleapis.com.evil.example/x','https://fcm.googleapis.com:8443/x'])assert.throws(()=>validateSubscription({...sub,endpoint}));
  assert.throws(()=>validateSubscription({...sub,keys:{}}));
});
test('el envío retira suscripciones expiradas y conserva fallos temporales',async()=>{
  const fake={sendNotification:async s=>{if(s.endpoint.endsWith('gone'))throw {statusCode:410};if(s.endpoint.endsWith('later'))throw {statusCode:503};}};
  const result=await dispatch(fake,[sub,{...sub,endpoint:'https://fcm.googleapis.com/gone'},{...sub,endpoint:'https://fcm.googleapis.com/later'}],{title:'Hola'});
  assert.deepEqual(result,{delivered:1,failed:2,expired:['https://fcm.googleapis.com/gone']});
});
