const ELFSIGHT_SCRIPT = 'https://elfsightcdn.com/platform.js';

let loadPromise: Promise<void> | null = null;

/** Carga el script de Elfsight una sola vez (Instagram Feed, etc.). */
export function loadElfsightPlatform(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${ELFSIGHT_SCRIPT}"]`);
    if (existing) {
      if (existing.dataset.elfsightLoaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Elfsight')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = ELFSIGHT_SCRIPT;
    script.async = true;
    script.onload = () => {
      script.dataset.elfsightLoaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error('No se pudo cargar Elfsight'));
    document.body.appendChild(script);
  });

  return loadPromise;
}
