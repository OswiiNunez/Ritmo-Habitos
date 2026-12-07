import http from 'node:http';
import { readFile,writeFile,mkdir,rename } from 'node:fs/promises';
import path from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import webpush from 'web-push';
import { validateSubscription,dispatch } from './push.mjs';

const {VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY,VAPID_SUBJECT,PUSH_ADMIN_TOKEN}=process.env;
if(!VAPID_PUBLIC_KEY||!VAPID_PRIVATE_KEY||!VAPID_SUBJECT||!PUSH_ADMIN_TOKEN||PUSH_ADMIN_TOKEN.length<32)throw new Error('Configura .env como se explica en README; el token debe tener al menos 32 caracteres.');
webpush.setVapidDetails(VAPID_SUBJECT,VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY);
const port=Number(process.env.PORT||4173),origin=process.env.PUBLIC_ORIGIN||`http://localhost:${port}`;
const dir=process.env.PUSH_DATA_DIR?path.resolve(process.env.PUSH_DATA_DIR):new URL('./data/',import.meta.url);
const file=process.env.PUSH_DATA_DIR?path.join(dir,'subscriptions.json'):new URL('./data/subscriptions.json',import.meta.url);
await mkdir(dir,{recursive:true});
let subscriptions=[];
try{subscriptions=JSON.parse(await readFile(file,'utf8')).map(validateSubscription);}catch(e){if(e.code!=='ENOENT')throw e;}
let writes=Promise.resolve(), sending=false;
function persist(){const data=JSON.stringify(subscriptions);writes=writes.catch(()=>{}).then(async()=>{const temporary=String(file)+'.tmp';const tempPath=temporary.startsWith('file:')?new URL(temporary):temporary;await writeFile(tempPath,data,{mode:0o600});await rename(tempPath,file);});return writes;}
const limits=new Map();
setInterval(()=>limits.clear(),60000).unref();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
async function body(req){let data='';for await(const chunk of req){data+=chunk;if(Buffer.byteLength(data)>8192)throw new Error('Solicitud demasiado grande.');}return JSON.parse(data);}
function authorized(value){const given=Buffer.from(value||''),expected=Buffer.from(`Bearer ${PUSH_ADMIN_TOKEN}`);return given.length===expected.length&&timingSafeEqual(given,expected);}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','same-origin');
  try {
    const url=new URL(req.url,origin);
    if(url.pathname.startsWith('/api/')) {
      const key=req.socket.remoteAddress,count=(limits.get(key)||0)+1;limits.set(key,count);
      if(count>120)return json(res,429,{error:'Demasiadas solicitudes.'});
      if(req.method==='GET'&&url.pathname==='/api/push/config')return json(res,200,{publicKey:VAPID_PUBLIC_KEY});
      if(req.headers.origin && req.headers.origin!==origin)return json(res,403,{error:'Origen no permitido.'});
      if(url.pathname==='/api/push/subscribe'&&req.headers.origin!==origin)return json(res,403,{error:'Se requiere un origen de la aplicación.'});
      if(url.pathname==='/api/push/subscribe'&&req.method==='POST') {
        const sub=validateSubscription(await body(req));
        if(!subscriptions.some(s=>s.endpoint===sub.endpoint)) {
          if(subscriptions.length>=100)return json(res,409,{error:'Demo limitada a 100 suscripciones.'});
          subscriptions.push(sub);await persist();
        }
        return json(res,201,{ok:true});
      }
      if(url.pathname==='/api/push/subscribe'&&req.method==='DELETE') {
        const {endpoint}=await body(req);subscriptions=subscriptions.filter(s=>s.endpoint!==endpoint);await persist();return json(res,200,{ok:true});
      }
      if(url.pathname==='/api/push/send'&&req.method==='POST') {
        if(!authorized(req.headers.authorization))return json(res,401,{error:'Token de administrador requerido.'});
        if(sending)return json(res,409,{error:'Hay un envío en curso.'});
        const data=await body(req);
        const payload={title:String(data.title||'Tu momento en Ritmo').slice(0,120),body:String(data.body||'Un pequeño paso cuenta.').slice(0,300),category:String(data.category||'all')};
        sending=true;
        try{const result=await dispatch(webpush,subscriptions,payload);subscriptions=subscriptions.filter(s=>!result.expired.includes(s.endpoint));await persist();return json(res,200,{delivered:result.delivered,failed:result.failed});}finally{sending=false;}
      }
      return json(res,404,{error:'Ruta no disponible.'});
    }
    if(req.method!=='GET')return json(res,405,{error:'Método no permitido.'});
    let pathname=decodeURIComponent(url.pathname);if(pathname==='/')pathname='/index.html';
    const base=path.resolve('dist'),target=path.resolve(base,'.'+pathname);
    if(!target.startsWith(base+path.sep))return json(res,403,{error:'Ruta no permitida.'});
    const content=await readFile(target);
    res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':pathname.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'});res.end(content);
  }catch(e){if(!res.headersSent)json(res,e.code==='ENOENT'?404:400,{error:e.code==='ENOENT'?'Archivo no encontrado.':'Solicitud no válida.'});else res.end();}
});
server.requestTimeout=15000;
server.listen(port,process.env.HOST||'127.0.0.1',()=>{console.log(`Ritmo + push: ${origin} (escuchando ${process.env.HOST||'127.0.0.1'}:${server.address().port})`);if(process.send)process.send({port:server.address().port});});
