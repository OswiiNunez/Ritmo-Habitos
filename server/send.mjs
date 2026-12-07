const endpoint=process.env.PUSH_SERVER_URL||'http://localhost:4173';
if(!process.env.PUSH_ADMIN_TOKEN)throw new Error('Falta PUSH_ADMIN_TOKEN.');
const result=await fetch(`${endpoint}/api/push/send`,{method:'POST',headers:{Authorization:`Bearer ${process.env.PUSH_ADMIN_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({title:'Tu momento en Ritmo',body:process.argv[2]||'Vuelve a tus hábitos. Un pequeño paso también cuenta.',category:'all'})});
console.log(`HTTP ${result.status}`,await result.json());
if(!result.ok)process.exitCode=1;
