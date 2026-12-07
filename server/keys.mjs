import webpush from 'web-push';
import { randomBytes } from 'node:crypto';
const keys=webpush.generateVAPIDKeys();
console.log(`# Copia en .env. No publiques ni compartas este contenido.\nVAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}\nVAPID_SUBJECT=mailto:tu-correo@example.com\nPUSH_ADMIN_TOKEN=${randomBytes(32).toString('hex')}\nPUBLIC_ORIGIN=http://localhost:4173\nPORT=4173`);
