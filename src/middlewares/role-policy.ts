import type { Role } from '../shared/constants/roles';

export function rolPermitido(role: Role, roles: readonly Role[]): boolean {
  return roles.includes(role);
}
