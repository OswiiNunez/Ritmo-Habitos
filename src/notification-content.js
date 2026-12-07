export function notificationContent({title,body,category='all'},test=false) {
  const safeCategory=['agua','ejercicio','estudio','personal'].includes(category)?category:'all';
  return {
    title:test?'Prueba de Ritmo':String(title||'Tu momento en Ritmo').slice(0,120),
    options:{body:String(body||'Un pequeño paso cuenta.').slice(0,300),icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',
      tag:test?'ritmo-test':`ritmo-${safeCategory}`,renotify:true,requireInteraction:test,
      data:{url:safeCategory==='all'?'/':`/?category=${safeCategory}`}}
  };
}
