# Supabase — Artintex

Ejecutá estos scripts **en orden** en el SQL Editor del proyecto Supabase de Artintex.

| # | Archivo | Qué hace |
|---|---------|----------|
| 1 | `SETUP_INICIAL.sql` | profiles, `is_profile_admin()`, productos, pedidos, RLS base |
| 2 | `CLIENTES_REMITOS_GESTION.sql` | clientes, remitos |
| 3 | `CUENTAS_CORRIENTES_SCHEMA.sql` | movimientos cuenta corriente |
| 4 | `TIENDA_SCHEMA.sql` | columnas tienda (sku, slug, activo) |
| 5 | `HOME_DESTACADOS.sql` | flags `home_nuevos`, `home_mas_vendido` |
| 6 | `VENDEDORES.sql` | tabla vendedores |
| 7 | `STORAGE_PRODUCTOS.sql` | bucket imágenes productos |
| 8 | `STORAGE_PRODUCTOS_ADMIN.sql` | políticas storage admin |
| 9 | `FIX_PROFILES_RLS_RECURSION.sql` | fix crítico auth/RLS |
| 10 | `PEDIDOS_TELEFONO_NORM.sql` | consulta mis pedidos |

## Primer usuario admin

```sql
UPDATE profiles SET role = 'admin' WHERE email = 'tu@email.com';
```

## Auth redirect

En Supabase → Authentication → URL Configuration:

- **Site URL**: `https://artintex.com.ar`
- **Redirect URLs**: `https://artintex.com.ar/reset-password`
