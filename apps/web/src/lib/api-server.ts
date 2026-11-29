import { cookies } from 'next/headers';
import { ApiError, serverApiRequest } from './api';
import type { SessionMember } from './types';

export async function serverApiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  return serverApiRequest<T>(path, cookieHeader || undefined, init);
}

export async function getServerSession(): Promise<SessionMember | null> {
  // When deployed on Vercel before API_INTERNAL_URL is configured, render public pages instantly.
  if (process.env.VERCEL && !process.env.API_INTERNAL_URL) {
    return null;
  }

  try {
    const res = await serverApiFetch<{ member: SessionMember }>('/auth/me');
    return res.member;
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      return null;
    }
    return null;
  }
}
