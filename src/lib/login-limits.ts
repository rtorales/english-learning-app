/** Reglas puras del límite de intentos de login (sin base, para poder probarlas). */

/** Ventana en la que se cuentan los intentos fallidos. */
export const LOGIN_WINDOW_MINUTES = 15
/** Intentos fallidos permitidos por email dentro de la ventana. */
export const MAX_FAILED_PER_EMAIL = 5
/** Intentos fallidos permitidos por IP dentro de la ventana (varias cuentas desde el mismo lugar). */
export const MAX_FAILED_PER_IP = 20

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Pura, para poder probarla sin base: ¿alguno de los dos contadores llegó a su tope? */
export function isOverLimit(failedForEmail: number, failedForIp: number): boolean {
  return failedForEmail >= MAX_FAILED_PER_EMAIL || failedForIp >= MAX_FAILED_PER_IP
}
