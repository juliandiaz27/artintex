-- ============================================
-- FIX: productos duplicados por SKU
-- Ejecutá cada bloque por separado en Supabase → SQL Editor.
-- ============================================

-- ---------- PASO 1: PREVIEW duplicados sin imagen ----------
SELECT p.id, p.sku, p.detalle, p.marca, p.created_at, p.imagen_url
FROM public.productos p
WHERE p.sku IS NOT NULL AND TRIM(p.sku) <> ''
  AND (p.imagen_url IS NULL OR TRIM(p.imagen_url) = '')
  AND EXISTS (
    SELECT 1 FROM public.productos p2
    WHERE LOWER(TRIM(p2.sku)) = LOWER(TRIM(p.sku))
      AND p2.id <> p.id
      AND p2.imagen_url IS NOT NULL AND TRIM(p2.imagen_url) <> ''
  )
ORDER BY p.sku, p.created_at;

-- ---------- PASO 2: BORRAR duplicados sin imagen ----------
DELETE FROM public.productos p
WHERE p.sku IS NOT NULL AND TRIM(p.sku) <> ''
  AND (p.imagen_url IS NULL OR TRIM(p.imagen_url) = '')
  AND EXISTS (
    SELECT 1 FROM public.productos p2
    WHERE LOWER(TRIM(p2.sku)) = LOWER(TRIM(p.sku))
      AND p2.id <> p.id
      AND p2.imagen_url IS NOT NULL AND TRIM(p2.imagen_url) <> ''
  );

-- ---------- PASO 3a: PREVIEW lo que queda duplicado ----------
SELECT sku, COUNT(*) AS cantidad
FROM public.productos
WHERE sku IS NOT NULL AND TRIM(sku) <> ''
GROUP BY sku
HAVING COUNT(*) > 1
ORDER BY cantidad DESC, sku;

-- Ver filas del SKU que falló el índice (ej. 10107460):
-- SELECT id, sku, detalle, marca, precio, created_at, imagen_url
-- FROM public.productos
-- WHERE LOWER(TRIM(sku)) = '10107460'
-- ORDER BY created_at;

-- ---------- PASO 3b: PREVIEW qué se borraría (conserva 1 por SKU) ----------
-- Regla: con imagen > con marca > más antiguo (created_at)
WITH ranked AS (
  SELECT
    id,
    sku,
    detalle,
    marca,
    created_at,
    imagen_url,
    ROW_NUMBER() OVER (
      PARTITION BY LOWER(TRIM(sku))
      ORDER BY
        (imagen_url IS NOT NULL AND TRIM(imagen_url) <> '') DESC,
        (marca IS NOT NULL AND TRIM(marca) <> '') DESC,
        created_at ASC
    ) AS rn
  FROM public.productos
  WHERE sku IS NOT NULL AND TRIM(sku) <> ''
)
SELECT id, sku, detalle, marca, created_at, imagen_url, rn
FROM ranked
WHERE rn > 1
ORDER BY sku, created_at;

-- ---------- PASO 3c: BORRAR el resto de duplicados (1 fila por SKU) ----------
-- Ejecutá solo si el SELECT anterior muestra filas que querés eliminar.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY LOWER(TRIM(sku))
      ORDER BY
        (imagen_url IS NOT NULL AND TRIM(imagen_url) <> '') DESC,
        (marca IS NOT NULL AND TRIM(marca) <> '') DESC,
        created_at ASC
    ) AS rn
  FROM public.productos
  WHERE sku IS NOT NULL AND TRIM(sku) <> ''
)
DELETE FROM public.productos
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- ---------- PASO 4: Verificar (debe devolver 0 filas) ----------
SELECT sku, COUNT(*) AS cantidad
FROM public.productos
WHERE sku IS NOT NULL AND TRIM(sku) <> ''
GROUP BY sku
HAVING COUNT(*) > 1;

-- ---------- PASO 5: Índice único (solo si el paso 4 no devuelve filas) ----------
DROP INDEX IF EXISTS public.productos_sku_idx;
CREATE UNIQUE INDEX IF NOT EXISTS productos_sku_unique_idx
ON public.productos (LOWER(TRIM(sku)))
WHERE sku IS NOT NULL AND TRIM(sku) <> '';
