import 'server-only';

import { z } from 'zod';

import {
  createUser,
  deleteUser,
  getCurrentUser,
  getPublicUser,
  listUsers,
  updateUser,
} from '@/lib/api/generated/sdk.gen';

import type { UserCreateSchema, UserUpdateSchema } from '@/lib/api/generated/types.gen';

import { getAuthorizationHeaders, type AuthenticatedApiContext } from '@/lib/api/request-context';
import { createApiError } from '@/lib/api/api-error';
import { getApiUrl } from '@/lib/api/server-url';

import { unwrapApiResult, unwrapApiVoid } from '@/lib/api/unwrap';

export async function fetchUsers(context: AuthenticatedApiContext) {
  const result = await listUsers({
    headers: getAuthorizationHeaders(context),
  });

  return unwrapApiResult(result);
}

export async function fetchCurrentUser(context: AuthenticatedApiContext) {
  const result = await getCurrentUser({
    headers: getAuthorizationHeaders(context),
  });

  return unwrapApiResult(result);
}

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

export async function fetchPublicUser(userId: string) {
  const result = await getPublicUser({
    path: {
      user_id: userId,
    },
  });

  return unwrapApiResult(result);
}

export async function registerUser(data: UserCreateSchema) {
  const result = await createUser({
    body: data,
  });

  return unwrapApiResult(result);
}

export async function updateUserProfile(
  userId: string,
  data: UserUpdateSchema,
  context: AuthenticatedApiContext,
) {
  const result = await updateUser({
    path: {
      user_id: userId,
    },
    body: data,
    headers: getAuthorizationHeaders(context),
  });

  return unwrapApiResult(result);
}

export async function deleteUserAccount(userId: string, context: AuthenticatedApiContext) {
  const result = await deleteUser({
    path: {
      user_id: userId,
    },
    headers: getAuthorizationHeaders(context),
  });

  return unwrapApiVoid(result);
}
