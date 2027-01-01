/**
 * Central environment configuration module.
 *
 * All VITE_ env variables are read here so the rest of the app
 * never calls `import.meta.env` directly — making it easy to
 * change variable names or add defaults in a single place.
 */

const readEnv = (key: string, fallback = ''): string => {
  const env = import.meta.env as Record<string, unknown>
  const value = env?.[key]
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

/** Nama daerah/wilayah, e.g. "${REGION_NAME}" */
export const REGION_NAME = readEnv('VITE_REGION_NAME', '${REGION_NAME}')

/** Path logo aplikasi di folder public/, e.g. "/logo-samsat.png" */
export const APP_LOGO = readEnv('VITE_APP_LOGO', '${APP_LOGO}')

// Logo Bapenda
export const APP_LOGO_BAPENDA = readEnv('VITE_APP_LOGO_BAPENDA', '${APP_LOGO_BAPENDA}')

// Logo Jasaraharja
export const APP_LOGO_JASARAHARJA = readEnv('VITE_APP_LOGO_JASARAHARJA', '${APP_LOGO_JASARAHARJA}')

// Logo Samsat
export const APP_LOGO_SAMSAT = readEnv('VITE_APP_LOGO_SAMSAT', '${APP_LOGO_SAMSAT}')

/**
 * Warna primary aplikasi (CSS hex), e.g. "#0066cc".
 * Diterapkan sebagai CSS custom property `--color-primary` di <html>.
 */
export const PRIMARY_COLOR = readEnv('VITE_PRIMARY_COLOR', '#0066cc')
