import { describe, expect, it } from '@jest/globals';
import { ConsultarPerfilUseCase } from './consultar-perfil.usecase.js';
import { demoEmployees, demoAnalyst } from '@nexo/auth';
const useCase = new ConsultarPerfilUseCase();
describe('perfil da identidade autenticada', () => {
  it('consulta o perfil próprio de Markus sem credenciais na resposta', () => {
    const markus = demoEmployees.find(
      (user) => user.email === 'markus@nexo.example',
    )!;
    expect(useCase.execute(markus)).toEqual({
      id: markus.sub,
      name: 'Markus Silva',
      email: markus.email,
      role: 'employee',
    });
  });
  it('aceita a identidade do analista sem ampliar o papel', () => {
    expect(useCase.execute(demoAnalyst).role).toBe('analyst');
  });
  it('recusa subject desconhecido mesmo com e-mail de fixture', () => {
    expect(() =>
      useCase.execute({
        ...demoEmployees[0]!,
        sub: '00000000-0000-4000-8000-000000000099',
      }),
    ).toThrow();
  });
  it('recusa troca de papel', () => {
    expect(() =>
      useCase.execute({ ...demoEmployees[0]!, role: 'analyst' }),
    ).toThrow();
  });
  it('recusa e-mail de outra identidade', () => {
    expect(() =>
      useCase.execute({ ...demoEmployees[0]!, email: demoEmployees[1]!.email }),
    ).toThrow();
  });
});
