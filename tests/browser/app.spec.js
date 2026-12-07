import {test,expect} from '@playwright/test';
test('CRUD, persistencia y filtro de hábitos sin errores de consola',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');await expect(page.getByRole('heading',{name:'Hoy cuenta.'})).toBeVisible();
  await page.getByRole('button',{name:'Sumar 1 a Tomar agua',exact:true}).click();
  await expect(page.locator('[data-habit]').filter({has:page.getByRole('heading',{name:'Tomar agua',exact:true})}).locator('.progress-number strong')).toHaveText('1');
  await page.reload();await expect(page.locator('.progress-number strong').first()).toHaveText('1');
  await page.getByRole('button',{name:'Nuevo hábito',exact:true}).click();
  await page.getByLabel('Nombre del hábito').fill('Leer antes de dormir');await page.getByLabel('Meta diaria').fill('20');await page.getByLabel('Unidad',{exact:true}).fill('páginas');await page.getByLabel('Sumar cada vez').fill('5');await page.getByLabel('Hora del recordatorio').fill('21:15');await page.getByLabel('Recordarme todos los días').check();await page.getByRole('button',{name:'Guardar hábito'}).click();
  await expect(page.getByRole('heading',{name:'Leer antes de dormir'})).toBeVisible();
  await page.getByRole('button',{name:'Editar Leer antes de dormir',exact:true}).click();await page.getByLabel('Nombre del hábito').fill('Leer por la noche');await page.getByRole('button',{name:'Guardar hábito'}).click();await expect(page.getByRole('heading',{name:'Leer por la noche'})).toBeVisible();
  await page.getByRole('button',{name:'Editar Leer por la noche',exact:true}).click();await page.getByRole('button',{name:'Eliminar',exact:true}).click();await page.getByRole('button',{name:'Confirmar eliminación',exact:true}).click();await expect(page.getByRole('heading',{name:'Leer por la noche'})).toHaveCount(0);
  await page.getByRole('button',{name:'Agua',exact:true}).click();await expect(page.locator('.habit-card')).toHaveCount(1);expect(errors).toEqual([]);
});
test('PWA precache, navegación offline y shortcut',async({page,context})=>{
  await page.goto('/?category=estudio');await expect(page.locator('.habit-card')).toHaveCount(1);await expect(page.getByRole('heading',{name:'Un momento para aprender'})).toBeVisible();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));});
  const manifest=await (await page.request.get('/manifest.json')).json();expect(manifest.shortcuts).toHaveLength(4);
  for(const icon of manifest.icons)expect((await page.request.get(icon.src)).ok()).toBeTruthy();
  await context.setOffline(true);await page.reload();await expect(page.getByRole('heading',{name:'Hoy cuenta.'})).toBeVisible();await expect(page.locator('.habit-card')).toHaveCount(1);await page.getByRole('button',{name:'Sumar 15 a Un momento para aprender',exact:true}).click();await expect(page.locator('.progress-number strong')).toHaveText('15');await context.setOffline(false);
});
test('responsive: móvil y escritorio no desbordan',async({page})=>{
  for(const width of [390,1440]){await page.setViewportSize({width,height:1000});await page.goto('/');await expect(page.locator('.habit-card')).toHaveCount(3);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:`test-results/ritmo-${width}.png`,fullPage:true});}
});
test('prueba de notificación con textos naturales',async({page,context})=>{
  await context.grantPermissions(['notifications']);await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.getByRole('button',{name:'Recordatorios',exact:true}).click();await expect(page.getByText('Para recibir los recordatorios a la hora que elijas, deja Ritmo abierto.',{exact:false})).toBeVisible();await page.getByRole('button',{name:'Probar notificación'}).click();await expect(page.getByRole('status')).toContainText('notificación de prueba');const notices=await page.evaluate(async()=>{const registration=await navigator.serviceWorker.ready;return (await registration.getNotifications({tag:'ritmo-test'})).map(n=>({title:n.title,tag:n.tag,renotify:n.renotify}));});expect(notices).toEqual([{title:'Prueba de Ritmo',tag:'ritmo-test',renotify:true}]);await expect(page.locator('body')).not.toContainText(/Service Worker|VAPID|HTTPS|SDK|JSON|servidor push/);
});

test('pantallas, formulario y errores sin detalles de desarrollo',async({page})=>{
  await page.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('QuotaExceededError: internal storage API failure','QuotaExceededError');};});
  await page.goto('/');
  const technical=/Service Worker|VAPID|HTTPS|SDK|JSON|servidor push|QuotaExceededError|storage API|PWA/;
  for(const screen of ['Mi día','Mi progreso','Recordatorios']){
    await page.getByRole('button',{name:screen,exact:true}).click();
    await expect(page.locator('body')).not.toContainText(technical);
  }
  await page.getByRole('button',{name:'Mi día',exact:true}).click();
  await page.getByRole('button',{name:'Sumar 1 a Tomar agua',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('No pudimos guardar el cambio. Inténtalo de nuevo.');
  await page.getByRole('button',{name:'Nuevo hábito',exact:true}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).not.toContainText(technical);
});

test('la prueba espera confirmación y muestra fallos sin afirmar un envío',async({page,context})=>{
  await context.grantPermissions(['notifications']);await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.getByRole('button',{name:'Recordatorios',exact:true}).click();
  await page.evaluate(()=>{
    const original=ServiceWorkerRegistration.prototype.showNotification;
    ServiceWorkerRegistration.prototype.showNotification=async function(...args){await new Promise(resolve=>{window.releaseTestNotice=resolve;});return original.apply(this,args);};
  });
  await page.getByRole('button',{name:'Probar notificación',exact:true}).click();
  await expect(page.getByRole('button',{name:'Enviando…',exact:true})).toBeDisabled();
  await expect(page.getByRole('status')).not.toContainText('Enviamos');
  await page.evaluate(()=>window.releaseTestNotice());
  await expect(page.getByRole('status')).toContainText('Enviamos la notificación de prueba');
  await page.evaluate(()=>{ServiceWorkerRegistration.prototype.showNotification=async()=>{throw new DOMException('Windows toast service rejected this request','NotAllowedError');};});
  await page.getByRole('button',{name:'Probar notificación',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('No pudimos mostrar el aviso');
  await expect(page.getByRole('status')).not.toContainText(/Enviamos|NotAllowedError|toast service/);
  await expect(page.getByRole('button',{name:'Probar notificación',exact:true})).toBeEnabled();
});
test('distribución de tarjetas y menú sin texto cortado',async({page})=>{
  for(const size of [{width:1440,height:900},{width:1280,height:600},{width:1024,height:600},{width:390,height:844}]){
    await page.setViewportSize(size);await page.goto('/');await page.getByRole('button',{name:'Recordatorios',exact:true}).click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    const notification=await page.locator('.notification-panel').boundingBox(),info=await page.locator('.info-panel').boundingBox(),schedule=await page.locator('.schedule-panel').boundingBox();
    if(size.width>1000){expect(Math.abs(info.x-notification.x)).toBeLessThan(2);expect(info.y-notification.y-notification.height).toBeGreaterThanOrEqual(18);expect(info.y-notification.y-notification.height).toBeLessThanOrEqual(23);expect(schedule.x).toBeGreaterThan(notification.x);}
    else {expect(schedule.y).toBeGreaterThan(notification.y);expect(info.y).toBeGreaterThan(schedule.y);}
    if(size.width>700){const fit=await page.locator('.sidebar-note').evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight,paragraphBottom:el.querySelector('p').getBoundingClientRect().bottom,noteBottom:el.getBoundingClientRect().bottom}));expect(fit.scroll).toBeLessThanOrEqual(fit.client+1);expect(fit.paragraphBottom).toBeLessThanOrEqual(fit.noteBottom);}
    await page.screenshot({path:'test-results/recordatorios-'+size.width+'x'+size.height+'.png',fullPage:true});
  }
});
