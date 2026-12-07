import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
async function worker(){
  const listeners={},notices=[];const self={__BUILD_ID:'test',__PRECACHE:['/index.html'],location:{origin:'https://ritmo.example'},addEventListener:(name,fn)=>listeners[name]=fn,registration:{showNotification:async(title,options)=>notices.push({title,options})},clients:{matchAll:async()=>[],openWindow:async url=>url}};
  vm.runInNewContext(await readFile('public/sw.js','utf8'),{self,importScripts:()=>{},URL,caches:{},fetch:()=>{}});
  return {listeners,notices};
}
test('simulación explícita y push remoto muestran notificaciones mediante el SW',async()=>{
  const {listeners,notices}=await worker();let task;
  listeners.message({data:{type:'SIMULATE_NOTIFICATION',title:'Simulación',body:'Hola',category:'agua'},waitUntil:p=>task=p});await task;
  assert.equal(notices[0].title,'Simulación');assert.equal(notices[0].options.renotify,true);assert.equal(notices[0].options.data.url,'/?category=agua');
  listeners.push({data:{json:()=>({title:'Push real',category:'https://evil.test'})},waitUntil:p=>task=p});await task;
  assert.equal(notices[1].options.data.url,'/');
});
test('el SW no intercepta API, POST ni recursos externos',async()=>{
  const {listeners}=await worker();
  for(const request of [{url:'https://ritmo.example/api/push/config',method:'GET'},{url:'https://ritmo.example/index.html',method:'POST'},{url:'https://other.test/a',method:'GET'}])listeners.fetch({request,respondWith:()=>assert.fail('No debe cachear esta solicitud')});
});
