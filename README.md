# Artintex — Panel admin

Panel de administración de [Artintex](https://artintex.com.ar/): distribuidor de cierres YKK® e insumos para calzado, textil y marroquinería.

Stack: React + Vite + Tailwind + Supabase.

## Inicio rápido

```bash
npm install
cp .env.example .env.local
# Completar VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_ADMIN_PATH
npm run dev
```

Login: `{VITE_ADMIN_PATH}/login` (por defecto `/artintex-panel-interno/login`).

## Supabase

Ver `supabase/README.md` para el orden de ejecución de los scripts SQL.

## Deploy (Vercel)

Variables requeridas:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (solo servidor, para `/api/create-user`)
- `VITE_ADMIN_PATH`
