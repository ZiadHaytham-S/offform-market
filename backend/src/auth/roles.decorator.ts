import { SetMetadata } from '@nestjs/common';
import { ROLES_KEY } from './roles.guard.js';
import { UserRole } from './user.schema.js';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
