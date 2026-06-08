import { supabase } from '../supabaseClient';
import type { Remito, RemitoInput, RemitoUpdate } from '../types/remito';

export class RemitosService {
  /**
   * Obtener todos los remitos
   */
  static async obtenerTodos(): Promise<Remito[]> {
    const { data, error } = await supabase
      .from('remitos')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al obtener remitos:', error);
      throw new Error(`Error al obtener remitos: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Obtener un remito por ID
   */
  static async obtenerPorId(id: string): Promise<Remito | null> {
    const { data, error } = await supabase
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

    return data;
  }

  /**
   * Crear un nuevo remito
   */
  static async crear(remitoData: RemitoInput): Promise<Remito> {
    const { data, error } = await supabase
      .from('remitos')
      .insert([remitoData])
      .select()
      .single();

    if (error) {
      console.error('Error al crear remito:', error);
      throw new Error(`Error al crear remito: ${error.message}`);
    }

    return data;
  }

  /**
   * Actualizar un remito existente
   */
  static async actualizar(remitoUpdate: RemitoUpdate): Promise<Remito> {
    const { id, ...updateData } = remitoUpdate;
    
    const { data, error } = await supabase
      .from('remitos')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error al actualizar remito:', error);
      throw new Error(`Error al actualizar remito: ${error.message}`);
    }

    return data;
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
   * Finalizar un remito (cambiar estado y generar número)
   */
  static async finalizar(id: string): Promise<Remito> {
    const { data, error } = await supabase
      .from('remitos')
      .update({ estado: 'finalizado' })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error al finalizar remito:', error);
      throw new Error(`Error al finalizar remito: ${error.message}`);
    }

    return data;
  }

  /**
   * Buscar remitos por texto
   */
  static async buscar(termino: string): Promise<Remito[]> {
    const { data, error } = await supabase
      .from('remitos')
      .select('*')
      .or(`cliente_nombre.ilike.%${termino}%,numero_comprobante.ilike.%${termino}%,observaciones.ilike.%${termino}%`)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al buscar remitos:', error);
      throw new Error(`Error al buscar remitos: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Obtener remitos por estado
   */
  static async obtenerPorEstado(estado: 'borrador' | 'finalizado' | 'anulado'): Promise<Remito[]> {
    const { data, error } = await supabase
      .from('remitos')
      .select('*')
      .eq('estado', estado)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error al obtener remitos por estado:', error);
      throw new Error(`Error al obtener remitos por estado: ${error.message}`);
    }

    return data || [];
  }
}
