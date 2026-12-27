/* ============================================================
   Dokunsal geri bildirim (Vibration API).
   Android WebView'de çalışması için manifestte VIBRATE izni
   gerekir; masaüstünde sessizce yok sayılır.
   ============================================================ */

export function canVibrate() {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

/** @param {number|number[]} pattern milisaniye veya [aç, kapat, aç, ...] */
export function pulse(pattern) {
  if (!canVibrate()) return false;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}
