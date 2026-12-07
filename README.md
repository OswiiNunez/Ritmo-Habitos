# Ritmo Hábitos

App en español para registrar hábitos, consultar el progreso y recibir recordatorios. Tiene una versión web instalable (PWA) y una versión móvil para Expo Go.

## Web

Desde la raíz del proyecto:

```sh
npm ci
npm run dev
```

Abre la dirección que aparece en la terminal. Para probar la PWA compilada, ejecuta `npm run build` y luego `npm run preview`.

## Móvil

```sh
cd mobile-expo
npm ci
npm start
```

Escanea el QR con Expo Go compatible con SDK 58. Conecta el teléfono y la computadora a la misma red Wi-Fi.

Los datos se guardan en cada dispositivo. Los recordatorios web requieren que la app esté abierta, salvo si se configura el servidor push opcional de `server/`.

Puedes correr `npm test` desde la raíz para la web o desde `mobile-expo` para la app móvil.
