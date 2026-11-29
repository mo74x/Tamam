import { SetMetadata } from '@nestjs/common';
import { MemberRole } from '../../generated/prisma/client.js';

export const ROLES_KEY = 'roles';

export interface SessionUser {
  memberId: string;
  sellerId: string;
  role: MemberRole;
  sid: string;
}

export interface AuthenticatedRequest {
  method: string;
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
  session: SessionUser;
}

export const Roles = (...roles: MemberRole[]) => SetMetadata(ROLES_KEY, roles);
