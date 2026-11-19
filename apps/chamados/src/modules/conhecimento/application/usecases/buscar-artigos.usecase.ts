import { Inject, Injectable } from '@nestjs/common';
import {
  ConhecimentoRepository,
  type Article,
} from '../../domain/repositories/conhecimento.repository.js';
@Injectable()
export class BuscarArtigosUseCase {
  constructor(
    @Inject(ConhecimentoRepository)
    private readonly repository: ConhecimentoRepository,
  ) {}
  execute(query: string): Promise<Article[]> {
    return this.repository.search(query);
  }
}
