import type { Impact, Priority } from '../contracts/ticket.js';
/** RN-03: impacto e urgência são fatos confirmados, nunca prioridade livre do LLM. */
export function classifyPriority(impact: Impact): Priority {
  if (impact.stopped && impact.affectedScope !== 'person') return 'critical';
  if (impact.stopped || impact.commitmentToday) return 'high';
  if (impact.workaround) return 'medium';
  return 'low';
}
