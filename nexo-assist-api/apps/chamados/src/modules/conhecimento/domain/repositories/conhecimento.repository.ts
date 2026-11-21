export interface Article {
  id: string;
  title: string;
  content: string;
  tags: string[];
}
export abstract class ConhecimentoRepository {
  abstract search(query: string): Promise<Article[]>;
}
