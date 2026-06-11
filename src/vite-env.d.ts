/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  /** Флаг MSW-моков полевых экранов (Wave 3) в dev. По умолчанию ВКЛ; 'false' — выключить. */
  readonly VITE_ENABLE_MSW?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
