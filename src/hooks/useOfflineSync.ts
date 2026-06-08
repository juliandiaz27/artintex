import { useEffect, useRef } from 'react';
import { syncPendingOps } from '../services/offlineRemitosService';

/**
 * Escucha el evento "online" y sincroniza la cola de operaciones pendientes con Supabase.
 * Opcionalmente llama a onSyncDone(processed, errors) después de sincronizar.
 */
export function useOfflineSync(onSyncDone?: (processed: number, errors: number) => void) {
  const onSyncDoneRef = useRef(onSyncDone);
  onSyncDoneRef.current = onSyncDone;

  useEffect(() => {
    const handleOnline = async () => {
      const { processed, errors } = await syncPendingOps();
      if (processed > 0 || errors > 0) {
        onSyncDoneRef.current?.(processed, errors);
      }
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);
}
