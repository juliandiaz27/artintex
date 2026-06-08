import { supabase } from '../supabaseClient';
import type { RemitoSimple, RemitoSimpleInput } from '../types/remitoSimple';

export class RemitosSimpleService {
  /**
   * Obtener todos los remitos
   */
  static async obtenerTodos(): Promise<RemitoSimple[]> {
    const { data, error } = await supabase
      .from('remitos')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al obtener remitos:', error);
      throw new Error(`Error al obtener remitos: ${error.message}`);
    }

    // Mapear datos de la tabla a RemitoSimple
    return (data || []).map(remito => ({
      id: remito.id,
      numero_comprobante: remito.numero_comprobante,
      fecha: remito.fecha || remito.fecha_emision,
      nombre: remito.nombre || remito.cliente_nombre,
      razon_social: remito.razon_social || remito.cliente_razon_social || remito.nombre || remito.cliente_nombre,
      total: remito.total,
      estado: remito.estado === 'finalizado' ? 'impreso' : (remito.estado || 'borrador'),
      cliente_telefono: remito.cliente_telefono,
      cliente_direccion: remito.cliente_direccion,
      cliente_colegio: remito.cliente_colegio,
      cliente_localidad: remito.cliente_localidad || remito.cliente_colegio,
      cliente_numero_cliente: remito.cliente_numero_cliente,
      observaciones: remito.observaciones,
      items_data: remito.items_data || remito.items || [],
      created_at: remito.created_at,
      impreso_por: remito.impreso_por,
      fecha_impresion: remito.fecha_impresion
    }));
  }

  /**
   * Obtener un remito por ID
   */
  static async obtenerPorId(id: string): Promise<RemitoSimple | null> {
    const { data: raw, error } = await supabase
      .from('remitos')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Remito no encontrado
      }
      console.error('Error al obtener remito:', error);
      throw new Error(`Error al obtener remito: ${error.message}`);
    }

    // La respuesta a veces llega como array de una fila [{ ... }] en lugar de objeto { ... }
    const data: Record<string, unknown> = Array.isArray(raw) && raw.length > 0
      ? (raw[0] as Record<string, unknown>)
      : (raw as Record<string, unknown>) ?? {};

    if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
      console.log('[RemitosSimpleService.obtenerPorId] Fila cruda de Supabase:', JSON.stringify(data, null, 2));
    }

    // Asegurar items_data como array (tabla puede tener items_data jsonb o items jsonb)
    let itemsData: unknown = data.items_data ?? data.items;
    if (typeof itemsData === 'string') {
      try {
        itemsData = JSON.parse(itemsData);
      } catch {
        itemsData = [];
      }
    }
    if (!Array.isArray(itemsData)) {
      itemsData = itemsData != null ? [itemsData] : [];
    }

    // Mapear leyendo todas las variantes de columnas (esquema antiguo usa cliente_*, fecha_emision, items)
    return {
      id: data.id as string,
      numero_comprobante: (data.numero_comprobante as string) ?? undefined,
      fecha: (data.fecha as string) || (data.fecha_emision as string) || '',
      nombre: (data.nombre as string) || (data.cliente_nombre as string) || '',
      razon_social: (data.razon_social as string) || (data.cliente_razon_social as string) || (data.nombre as string) || (data.cliente_nombre as string) || '',
      total: Number(data.total) ?? 0,
      estado: (data.estado === 'finalizado' ? 'impreso' : (data.estado as string) || 'borrador') as 'borrador' | 'impreso',
      cliente_telefono: (data.cliente_telefono as string) ?? undefined,
      cliente_direccion: (data.cliente_direccion as string) ?? undefined,
      cliente_colegio: (data.cliente_colegio as string) ?? undefined,
      cliente_localidad: (data.cliente_localidad as string) || (data.cliente_colegio as string) || undefined,
      cliente_numero_cliente: (data.cliente_numero_cliente as string) ?? undefined,
      observaciones: (data.observaciones as string) ?? undefined,
      items_data: itemsData as RemitoSimple['items_data'],
      created_at: (data.created_at as string) || '',
      impreso_por: (data.impreso_por as string) ?? undefined,
      fecha_impresion: (data.fecha_impresion as string) ?? undefined
    };
  }

  /**
   * Registrar que un remito fue impreso (quién y cuándo)
   */
  static async registrarImpresion(remitoId: string, emailUsuario: string): Promise<void> {
    const { error } = await supabase
      .from('remitos')
      .update({
        impreso_por: emailUsuario,
        fecha_impresion: new Date().toISOString()
      })
      .eq('id', remitoId);

    if (error) {
      console.error('Error al registrar impresión:', error);
      throw new Error(`Error al registrar impresión: ${error.message}`);
    }
  }

  /**
   * Crear un nuevo remito
   */
  static async crear(remitoData: RemitoSimpleInput): Promise<RemitoSimple> {
    // Calcular subtotal y descuento_total desde los items si están disponibles
    let subtotal = 0;
    let descuentoTotal = 0;
    
    if (remitoData.items_data && Array.isArray(remitoData.items_data)) {
      subtotal = remitoData.items_data.reduce((sum: number, item: any) => {
        return sum + ((item.cantidad || 0) * (item.precio || 0));
      }, 0);
      
      descuentoTotal = remitoData.items_data.reduce((sum: number, item: any) => {
        const subtotalItem = (item.cantidad || 0) * (item.precio || 0);
        return sum + (subtotalItem * ((item.descuento || 0) / 100));
      }, 0);
    }
    
    // Mapear campos de RemitoSimpleInput a la estructura de la tabla remitos
    // La tabla usa estructura simplificada: nombre, razon_social, fecha
    const remitoParaInsertar: any = {
      fecha: remitoData.fecha,
      nombre: remitoData.nombre,
      razon_social: remitoData.razon_social,
      total: remitoData.total,
      estado: remitoData.estado === 'impreso' ? 'impreso' : 'borrador',
      items_data: remitoData.items_data || []
    };
    
    // Agregar campos opcionales solo si existen
    if (remitoData.cliente_telefono) {
      remitoParaInsertar.cliente_telefono = remitoData.cliente_telefono;
    }
    if (remitoData.cliente_direccion) {
      remitoParaInsertar.cliente_direccion = remitoData.cliente_direccion;
    }
    if (remitoData.cliente_localidad ?? remitoData.cliente_colegio) {
      remitoParaInsertar.cliente_colegio = remitoData.cliente_localidad ?? remitoData.cliente_colegio;
    }
    if (remitoData.cliente_numero_cliente) {
      remitoParaInsertar.cliente_numero_cliente = remitoData.cliente_numero_cliente;
    }
    if (remitoData.observaciones) {
      remitoParaInsertar.observaciones = remitoData.observaciones;
    }

    const { data: raw, error } = await supabase
      .from('remitos')
      .insert([remitoParaInsertar])
      .select()
      .single();

    if (error) {
      console.error('Error al crear remito:', error);
      throw new Error(`Error al crear remito: ${error.message}`);
    }

    // Supabase a veces devuelve un array en lugar de un objeto
    const data = (Array.isArray(raw) && raw.length > 0 ? raw[0] : raw) as Record<string, unknown>;

    // Mapear respuesta de vuelta a RemitoSimple (la tabla puede usar fecha o fecha_emision)
    const fecha = (data.fecha_emision ?? data.fecha) as string | undefined;
    const id = data.id as string | undefined;
    if (!id && import.meta.env?.DEV) {
      console.warn('[RemitosSimpleService.crear] Respuesta de Supabase sin id:', raw);
    }

    return {
      id: id ?? '',
      numero_comprobante: data.numero_comprobante as string | undefined,
      fecha: fecha ?? remitoData.fecha,
      nombre: (data.nombre || data.cliente_nombre || '') as string,
      razon_social: (data.razon_social || data.cliente_razon_social || data.cliente_nombre || '') as string,
      total: (data.total ?? remitoData.total) as number,
      estado: (data.estado === 'finalizado' ? 'impreso' : 'borrador') as 'borrador' | 'impreso',
      cliente_telefono: data.cliente_telefono as string | undefined,
      cliente_direccion: data.cliente_direccion as string | undefined,
      cliente_colegio: data.cliente_colegio as string | undefined,
      cliente_localidad: (data.cliente_localidad || data.cliente_colegio) as string | undefined,
      cliente_numero_cliente: data.cliente_numero_cliente as string | undefined,
      observaciones: data.observaciones as string | undefined,
      items_data: (data.items_data || data.items || remitoData.items_data || []) as RemitoSimple['items_data'],
      created_at: (data.created_at as string) || new Date().toISOString()
    };
  }

  /**
   * Actualizar un remito existente
   */
  static async actualizar(id: string, remitoData: Partial<RemitoSimpleInput>): Promise<RemitoSimple> {
    // Mapear campos de RemitoSimpleInput a la estructura de la tabla remitos
    // La tabla usa estructura simplificada: nombre, razon_social, fecha
    const remitoParaActualizar: any = {};
    
    if (remitoData.fecha !== undefined) {
      remitoParaActualizar.fecha = remitoData.fecha;
    }
    if (remitoData.nombre !== undefined) {
      remitoParaActualizar.nombre = remitoData.nombre;
    }
    if (remitoData.razon_social !== undefined) {
      remitoParaActualizar.razon_social = remitoData.razon_social;
    }
    if (remitoData.total !== undefined) {
      remitoParaActualizar.total = remitoData.total;
    }
    if (remitoData.estado !== undefined) {
      remitoParaActualizar.estado = remitoData.estado; // Mantener 'impreso' o 'borrador'
    }
    if (remitoData.cliente_telefono !== undefined) {
      remitoParaActualizar.cliente_telefono = remitoData.cliente_telefono;
    }
    if (remitoData.cliente_direccion !== undefined) {
      remitoParaActualizar.cliente_direccion = remitoData.cliente_direccion;
    }
    if (remitoData.cliente_localidad !== undefined || remitoData.cliente_colegio !== undefined) {
      remitoParaActualizar.cliente_colegio = remitoData.cliente_localidad ?? remitoData.cliente_colegio;
    }
    if (remitoData.cliente_numero_cliente !== undefined) {
      remitoParaActualizar.cliente_numero_cliente = remitoData.cliente_numero_cliente;
    }
    if (remitoData.observaciones !== undefined) {
      remitoParaActualizar.observaciones = remitoData.observaciones;
    }
    if (remitoData.items_data !== undefined) {
      remitoParaActualizar.items_data = remitoData.items_data;
    }

    const { data: raw, error } = await supabase
      .from('remitos')
      .update(remitoParaActualizar)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error al actualizar remito:', error);
      throw new Error(`Error al actualizar remito: ${error.message}`);
    }

    // Supabase a veces devuelve un array en lugar de un objeto
    const data = (Array.isArray(raw) && raw.length > 0 ? raw[0] : raw) as Record<string, unknown>;

    // Mapear respuesta de vuelta a RemitoSimple
    return {
      id: data.id as string,
      numero_comprobante: data.numero_comprobante as string | undefined,
      fecha: data.fecha || data.fecha_emision,
      nombre: data.nombre || data.cliente_nombre,
      razon_social: data.razon_social || data.cliente_razon_social || data.nombre || data.cliente_nombre,
      total: data.total,
      estado: data.estado === 'finalizado' ? 'impreso' : (data.estado || 'borrador'),
      cliente_telefono: data.cliente_telefono,
      cliente_direccion: data.cliente_direccion,
      cliente_colegio: data.cliente_colegio,
      cliente_localidad: data.cliente_localidad || data.cliente_colegio,
      cliente_numero_cliente: data.cliente_numero_cliente,
      observaciones: data.observaciones,
      items_data: data.items_data || data.items || [],
      created_at: data.created_at,
      impreso_por: data.impreso_por,
      fecha_impresion: data.fecha_impresion
    };
  }

  /**
   * Eliminar un remito
   */
  static async eliminar(id: string): Promise<void> {
    const { error } = await supabase
      .from('remitos')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error al eliminar remito:', error);
      throw new Error(`Error al eliminar remito: ${error.message}`);
    }
  }

  /**
   * Buscar remitos por texto
   */
  static async buscar(termino: string): Promise<RemitoSimple[]> {
    const { data, error } = await supabase
      .from('remitos')
      .select('*')
      .or(`nombre.ilike.%${termino}%,razon_social.ilike.%${termino}%,cliente_nombre.ilike.%${termino}%,cliente_colegio.ilike.%${termino}%,numero_comprobante.ilike.%${termino}%`)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al buscar remitos:', error);
      throw new Error(`Error al buscar remitos: ${error.message}`);
    }

    // Mapear datos de la tabla a RemitoSimple
    return (data || []).map(remito => ({
      id: remito.id,
      numero_comprobante: remito.numero_comprobante,
      fecha: remito.fecha || remito.fecha_emision,
      nombre: remito.nombre || remito.cliente_nombre,
      razon_social: remito.razon_social || remito.cliente_razon_social || remito.nombre || remito.cliente_nombre,
      total: remito.total,
      estado: remito.estado === 'finalizado' ? 'impreso' : (remito.estado || 'borrador'),
      cliente_telefono: remito.cliente_telefono,
      cliente_direccion: remito.cliente_direccion,
      cliente_colegio: remito.cliente_colegio,
      observaciones: remito.observaciones,
      items_data: remito.items_data || remito.items || [],
      created_at: remito.created_at
    }));
  }

  /**
   * Obtener remitos por estado
   */
  static async obtenerPorEstado(estado: 'borrador' | 'impreso'): Promise<RemitoSimple[]> {
    // La tabla puede usar 'impreso' directamente o 'finalizado'
    const { data, error } = await supabase
      .from('remitos')
      .select('*')
      .or(`estado.eq.${estado},estado.eq.${estado === 'impreso' ? 'finalizado' : 'borrador'}`)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al obtener remitos por estado:', error);
      throw new Error(`Error al obtener remitos por estado: ${error.message}`);
    }

    // Mapear datos de la tabla a RemitoSimple
    return (data || []).map(remito => ({
      id: remito.id,
      numero_comprobante: remito.numero_comprobante,
      fecha: remito.fecha || remito.fecha_emision,
      nombre: remito.nombre || remito.cliente_nombre,
      razon_social: remito.razon_social || remito.cliente_razon_social || remito.nombre || remito.cliente_nombre,
      total: remito.total,
      estado: remito.estado === 'finalizado' ? 'impreso' : (remito.estado || 'borrador'),
      cliente_telefono: remito.cliente_telefono,
      cliente_direccion: remito.cliente_direccion,
      cliente_colegio: remito.cliente_colegio,
      observaciones: remito.observaciones,
      items_data: remito.items_data || remito.items || [],
      created_at: remito.created_at
    }));
  }
}
