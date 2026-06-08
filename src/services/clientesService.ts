import { supabase } from '../supabaseClient';
import type { Cliente, ClienteInput, ClienteUpdate } from '../types/cliente';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class ClientesService {
  /** Tamaño de página para evitar el límite de 1000 de Supabase */
  private static readonly LIMITE_PAGINA = 1000;
  /** Máximo de páginas (evitar tormenta de requests y timeouts) */
  private static readonly MAX_PAGINAS = 10;
  /** Pausa entre páginas para no saturar Supabase (ms) */
  private static readonly DELAY_ENTRE_PAGINAS_MS = 400;

  /**
   * Obtener todos los clientes (pagina con delay entre requests para no saturar)
   */
  static async obtenerTodos(): Promise<Cliente[]> {
    const todos: Cliente[] = [];
    let desde = 0;
    let paginas = 0;

    while (paginas < this.MAX_PAGINAS) {
      const { data, error } = await supabase
        .from('clientes')
        .select('*')
        .order('codigo', { ascending: true, nullsFirst: false })
        .range(desde, desde + this.LIMITE_PAGINA - 1);

      if (error) {
        console.error('Error al obtener clientes:', error);
        throw new Error(`Error al obtener clientes: ${error.message}`);
      }

      const fila = data || [];
      todos.push(...fila);
      if (fila.length < this.LIMITE_PAGINA) break;
      desde += this.LIMITE_PAGINA;
      paginas++;
      await delay(this.DELAY_ENTRE_PAGINAS_MS);
    }

    return todos;
  }

  /**
   * Obtener un cliente por ID
   */
  static async obtenerPorId(id: string): Promise<Cliente | null> {
    const { data, error } = await supabase
      .from('clientes')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Cliente no encontrado
      }
      console.error('Error al obtener cliente:', error);
      throw new Error(`Error al obtener cliente: ${error.message}`);
    }

    return data;
  }

  /**
   * Crear un nuevo cliente
   */
  static async crear(clienteData: ClienteInput): Promise<Cliente> {
    const { data, error } = await supabase
      .from('clientes')
      .insert([clienteData])
      .select()
      .single();

    if (error) {
      console.error('Error al crear cliente:', error);
      throw new Error(`Error al crear cliente: ${error.message}`);
    }

    return data;
  }

  /**
   * Actualizar un cliente existente
   */
  static async actualizar(clienteUpdate: ClienteUpdate): Promise<Cliente> {
    const { id, ...updateData } = clienteUpdate;
    
    const { data, error } = await supabase
      .from('clientes')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error al actualizar cliente:', error);
      throw new Error(`Error al actualizar cliente: ${error.message}`);
    }

    const row = Array.isArray(data) && data.length > 0 ? data[0] : data;
    return row;
  }

  /**
   * Eliminar un cliente
   */
  static async eliminar(id: string): Promise<void> {
    const { error } = await supabase
      .from('clientes')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error al eliminar cliente:', error);
      throw new Error(`Error al eliminar cliente: ${error.message}`);
    }
  }

  /**
   * Eliminar todos los clientes (útil para vaciar y volver a cargar).
   * Borra en lotes para evitar "Bad request" por límite de la API.
   */
  static async eliminarTodos(): Promise<number> {
    const todos = await this.obtenerTodos();
    if (todos.length === 0) return 0;
    const TAMANO_LOTE = 50;
    for (let i = 0; i < todos.length; i += TAMANO_LOTE) {
      const lote = todos.slice(i, i + TAMANO_LOTE).map((c) => c.id);
      const { error } = await supabase.from('clientes').delete().in('id', lote);
      if (error) {
        console.error('Error al eliminar clientes (lote):', error);
        throw new Error(`Error al eliminar clientes: ${error.message}`);
      }
    }
    return todos.length;
  }

  /**
   * Buscar clientes por texto
   */
  static async buscar(termino: string): Promise<Cliente[]> {
    const terminoTrim = termino.trim();
    const filtro = `codigo.ilike.%${terminoTrim}%,razon_social.ilike.%${terminoTrim}%,nombre.ilike.%${terminoTrim}%,localidad.ilike.%${terminoTrim}%`;

    const { data, error } = await supabase
      .from('clientes')
      .select('*')
      .or(filtro)
      .order('codigo', { ascending: true, nullsFirst: false });

    if (error) {
      console.error('Error al buscar clientes:', error);
      throw new Error(`Error al buscar clientes: ${error.message}`);
    }

    return data || [];
  }
}
