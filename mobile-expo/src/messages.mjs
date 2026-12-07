// Solo los mensajes preparados para el usuario se muestran en pantalla.
export function userError(message) {
  const error=new Error(message);
  error.publicMessage=message;
  return error;
}
export function userMessage(error,fallback='Algo salió mal. Inténtalo de nuevo.') {
  return typeof error?.publicMessage==='string'?error.publicMessage:fallback;
}
