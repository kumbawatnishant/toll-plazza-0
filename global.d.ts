interface ImportMetaEnv {
  readonly VITE_PRINT_AGENT_URL?: string
  readonly VITE_APP_TIMEZONE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
