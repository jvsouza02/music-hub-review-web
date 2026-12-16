import 'server-only';

import type { CreateClientConfig } from '@/lib/api/generated/client.gen';
import { getApiBaseUrl } from '@/lib/api/server-url';

export const createClientConfig: CreateClientConfig = (config) => ({
  ...config,
  baseUrl: getApiBaseUrl(),
});
