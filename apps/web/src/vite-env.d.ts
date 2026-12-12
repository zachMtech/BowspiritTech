/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AWS_REGION?: string;
  readonly VITE_COGNITO_USER_POOL_ID?: string;
  readonly VITE_COGNITO_CLIENT_ID?: string;
  readonly VITE_AUTH_CHECK_URL?: string;
  readonly VITE_GAME_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
