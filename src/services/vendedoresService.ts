import { supabase } from '../supabaseClient';
import type { Vendedor, VendedorInput, VendedorUpdate } from '../types/vendedor';
import type { VendedorConfig } from '../config/vendedores';

export function vendedorToConfig(v: Vendedor): VendedorConfig {
  return {
    id: v.slug,
    label: v.nombre,
    phone: v.telefono_whatsapp,
  };
}

/** Solo dígitos (código país + número, ej. 54911…) */
export function normalizarTelefonoWhatsApp(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function slugFromNombre(nombre: string): string {
  const base = nombre
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'vendedor';
}

export class VendedoresService {
  static async listarActivos(): Promise<Vendedor[]> {
    const { data, error } = await supabase
      .from('vendedores')
      .select('*')
      .eq('activo', true)
      .order('orden', { ascending: true })
      .order('nombre', { ascending: true });

    if (error) {
      console.error('Error al listar vendedores activos:', error);
      throw new Error(`Error al cargar vendedores: ${error.message}`);
    }

    return data ?? [];
  }

  static async listarTodos(): Promise<Vendedor[]> {
    const { data, error } = await supabase
      .from('vendedores')
      .select('*')
      .order('orden', { ascending: true })
      .order('nombre', { ascending: true });

    if (error) {
      console.error('Error al listar vendedores:', error);
      throw new Error(`Error al cargar vendedores: ${error.message}`);
    }

    return data ?? [];
  }

  static async crear(input: VendedorInput): Promise<Vendedor> {
    const payload = {
      slug: input.slug.trim().toLowerCase(),
      nombre: input.nombre.trim(),
      telefono_whatsapp: normalizarTelefonoWhatsApp(input.telefono_whatsapp),
      activo: input.activo ?? true,
      orden: input.orden ?? 0,
    };

    const { data, error } = await supabase.from('vendedores').insert([payload]).select().single();

    if (error) {
      console.error('Error al crear vendedor:', error);
      if (error.code === '23505') {
        throw new Error('Ya existe un vendedor con ese identificador (slug).');
      }
      throw new Error(`Error al crear vendedor: ${error.message}`);
    }

    return data;
  }

  static async actualizar(input: VendedorUpdate): Promise<Vendedor> {
    const { id, ...rest } = input;
    const payload: Record<string, unknown> = {};

    if (rest.slug !== undefined) payload.slug = rest.slug.trim().toLowerCase();
    if (rest.nombre !== undefined) payload.nombre = rest.nombre.trim();
    if (rest.telefono_whatsapp !== undefined) {
      payload.telefono_whatsapp = normalizarTelefonoWhatsApp(rest.telefono_whatsapp);
    }
    if (rest.activo !== undefined) payload.activo = rest.activo;
    if (rest.orden !== undefined) payload.orden = rest.orden;

    const { data, error } = await supabase
      .from('vendedores')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error al actualizar vendedor:', error);
      if (error.code === '23505') {
        throw new Error('Ya existe otro vendedor con ese identificador (slug).');
      }
      throw new Error(`Error al actualizar vendedor: ${error.message}`);
    }

    return data;
  }

  static async eliminar(id: string): Promise<void> {
    const { error } = await supabase.from('vendedores').delete().eq('id', id);

    if (error) {
      console.error('Error al eliminar vendedor:', error);
      throw new Error(`Error al eliminar vendedor: ${error.message}`);
    }
  }
}
