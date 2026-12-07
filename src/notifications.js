import {notificationContent} from './notification-content.js';
import {userError} from './messages.js';
let registration;
export async function initNotifications() {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    registration = await navigator.serviceWorker.register('/sw.js');
    registration = await navigator.serviceWorker.ready;
  }
}
export async function permission() {
  return 'Notification' in window ? Notification.permission : 'unsupported';
}
export async function enableNotifications() {
  if (!('Notification' in window) || !registration) throw userError('Las notificaciones no están disponibles aquí. Prueba con Chrome o Edge.');
  if (await Notification.requestPermission() !== 'granted') throw userError('Permite las notificaciones en los ajustes de tu navegador para recibir avisos.');
}
export async function notify(content,simulation=false) {
  if(await permission()!=='granted')throw userError('Primero activa el permiso de notificaciones.');
  if(!registration?.active || typeof registration.showNotification!=='function')throw userError('No pudimos preparar el aviso. Actualiza Ritmo e inténtalo de nuevo.');
  const {title,options}=notificationContent(content,simulation);
  try {
    // Esperar la API real evita confirmar un simple postMessage sin resultado.
    // Una resolución confirma aceptación por el navegador, no un banner de Windows.
    await registration.showNotification(title,options);
  }catch{
    throw userError('No pudimos mostrar el aviso. Revisa las notificaciones de tu navegador y vuelve a intentarlo.');
  }
}
export async function subscribePush() {
  if (!registration || !('PushManager' in window)) throw userError('Estos avisos no están disponibles en tu navegador.');
  if (await permission() !== 'granted') throw userError('Primero activa las notificaciones.');
  const response = await fetch('/api/push/config',{cache:'no-store'});
  if (!response.ok) throw userError('Esta opción aún no está disponible. Puedes seguir usando tus recordatorios.');
  const {publicKey} = await response.json();
  const padding = '='.repeat((4-publicKey.length%4)%4);
  const bytes = Uint8Array.from(atob((publicKey+padding).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
  const saved = await fetch('/api/push/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(subscription)});
  if (!saved.ok) throw userError('No pudimos activar estos avisos. Inténtalo de nuevo.');
}
export async function unsubscribePush() {
  const sub = await registration?.pushManager?.getSubscription();
  if (!sub) return;
  const r = await fetch('/api/push/subscribe',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})});
  if (!r.ok) throw userError('No pudimos desactivar estos avisos. Inténtalo de nuevo.');
  await sub.unsubscribe();
}

// Solo ofrecer esta opción cuando el servicio esté disponible.
export async function extraNotificationsAvailable() {
  if(!registration || !('PushManager' in window))return false;
  try {
    const response=await fetch('/api/push/config',{cache:'no-store'});
    if(!response.ok)return false;
    const config=await response.json();
    return typeof config.publicKey==='string' && config.publicKey.length>0;
  }catch{return false;}
}
