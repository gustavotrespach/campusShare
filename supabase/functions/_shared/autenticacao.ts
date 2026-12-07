import { AppError } from './erros.ts';

// Token do header Authorization: "Bearer <jwt>". Sem ele, 401 antes de chamar qualquer serviço.
export function tokenDaRequisicao(req: Request, mensagem: string): string {
  const autorizacao = req.headers.get('authorization') ?? '';
  const [esquema, token] = autorizacao.split(' ');
  if (esquema?.toLowerCase() !== 'bearer' || !token) {
    throw new AppError(401, 'NAO_AUTENTICADO', mensagem);
  }
  return token;
}
