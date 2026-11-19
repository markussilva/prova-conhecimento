import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ConhecimentoRepository,
  type Article,
} from '../../domain/repositories/conhecimento.repository.js';
@Injectable()
export class PostgresConhecimentoRepository extends ConhecimentoRepository {
  constructor(@Inject(DataSource) private readonly db: DataSource) {
    super();
  }
  search(query: string): Promise<Article[]> {
    return this.db.query(
      `SELECT id,title,content,tags FROM articles
      WHERE to_tsvector('portuguese', title || ' ' || content) @@ plainto_tsquery('portuguese',$1)
      ORDER BY id LIMIT 5`,
      [query],
    );
  }
}
