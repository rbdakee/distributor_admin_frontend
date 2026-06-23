/// <reference types="vite/client" />

interface ImportMetaEnv {
  // API_BASE_URL намеренно НЕ здесь: это серверная переменная (dev-proxy + edge-middleware),
  // в клиентский бандл (import.meta.env) она не попадает.
  /** Флаг MSW-моков полевых экранов (Wave 3) в dev. По умолчанию ВКЛ; 'false' — выключить. */
  readonly VITE_ENABLE_MSW?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
