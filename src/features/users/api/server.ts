import 'server-only';

import { z } from 'zod';

import { createApiError } from '@/lib/api/api-error';
import { getApiUrl } from '@/lib/api/server-url';


const publicUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
});

const publicUsersSchema = z.array(publicUserSchema);

export async function fetchPublicUsers(userIds: string[]) {
  const uniqueUserIds = [...new Set(userIds)];

  if (uniqueUserIds.length === 0) {
    return [];
  }

  if (uniqueUserIds.length > 100 || uniqueUserIds.some((id) => !z.string().uuid().safeParse(id).success)) {
    throw new Error('A lista de autores contém identificadores inválidos.');
  }

  const url = new URL(getApiUrl('/api/v1/users/public'));

  for (const userId of uniqueUserIds) {
    url.searchParams.append('ids', userId);
  }

  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(5_000),
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw createApiError(response, payload);
  }

  const parsed = publicUsersSchema.safeParse(payload);

  if (!parsed.success) {
    throw new Error('O servidor retornou uma lista de autores inválida.');
  }

  return parsed.data;
}
