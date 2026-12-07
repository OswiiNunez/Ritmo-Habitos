const HOSTS = ['fcm.googleapis.com','updates.push.services.mozilla.com','updates-autopush.stage.mozaws.net','web.push.apple.com'];
export function validateSubscription(s) {
  let url;
  try { url=new URL(s.endpoint); } catch { throw new Error('Endpoint no válido.'); }
  const host=url.hostname;
  const allowed=HOSTS.includes(host) || host.endsWith('.notify.windows.com') || host==='notify.windows.com';
  if(url.protocol!=='https:' || !allowed || url.username || url.password || (url.port && url.port!=='443') || url.hash) throw new Error('Proveedor push no admitido.');
  if(!/^[A-Za-z0-9_-]{80,100}$/.test(s.keys?.p256dh||'') || !/^[A-Za-z0-9_-]{20,30}$/.test(s.keys?.auth||'')) throw new Error('Claves de suscripción no válidas.');
  return {endpoint:url.href,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth},expirationTime:null};
}
export async function dispatch(webpush,subscriptions,payload) {
  let delivered=0,failed=0;const expired=[];
  for(const subscription of subscriptions) {
    try { await webpush.sendNotification(subscription,JSON.stringify(payload),{TTL:3600,timeout:10000});delivered++; }
    catch(e){failed++;if(e.statusCode===404||e.statusCode===410)expired.push(subscription.endpoint);}
  }
  return {delivered,failed,expired};
}
