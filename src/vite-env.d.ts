/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_INSTANCE_LABEL?: string;
  readonly VITE_DEFAULT_FORMATION?: string;
  readonly VITE_TACTICAL_MODE?: string;
  readonly VITE_SECURITY_LEVEL?: string;
  readonly VITE_ENABLE_SLIDES?: string;
  readonly VITE_DYNAMIC_GRAPHICS_QUALITY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
