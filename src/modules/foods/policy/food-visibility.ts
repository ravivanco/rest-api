import type { AuthUser } from '../../../types/common.types';

type UsuarioAlimentos = Pick<AuthUser, 'role' | 'id_perfil'>;

export function puedeVerAlimento(
  user: UsuarioAlimentos | undefined,
  food: { id_perfil: number | null },
): boolean {
  return food.id_perfil === null ||
    (user !== undefined && (user.role !== 'paciente' || user.id_perfil === food.id_perfil));
}

export function idPerfilParaListarAlimentos(
  user: UsuarioAlimentos | undefined,
  idPerfilQuery: unknown,
): number | undefined {
  if (user?.role === 'paciente') {
    return user.id_perfil ?? undefined;
  }
  if (user?.role === 'nutricionista' || user?.role === 'administrador') {
    return idPerfilQuery ? parseInt(String(idPerfilQuery), 10) : undefined;
  }
  return undefined;
}
