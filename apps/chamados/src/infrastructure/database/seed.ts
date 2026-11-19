import { randomUUID } from 'node:crypto';
import {
  calculateDeadline,
  classifyPriority,
  type TicketDraft,
} from '@nexo/shared';
import { demoEmployees } from '@nexo/auth';
import { createDataSource } from './data-source.js';
const articles = [
  [
    'vpn-809',
    'VPN com erro 809',
    'Windows 10: reinstale o cliente pelo portal de softwares e reinicie. No Windows 11, abra um chamado.',
    ['vpn', 'windows'],
  ],
  [
    'hours',
    'Horário do service desk',
    'Segunda a sexta, das 8h às 18h. Chamados críticos têm plantão 24 horas.',
    ['horario'],
  ],
  [
    'sap',
    'SAP bloqueado',
    'Use o portal de recuperação de senha. Se continuar bloqueado, informe o identificador do usuário ao suporte. Nunca envie senhas.',
    ['sap', 'acesso'],
  ],
  [
    'monitor',
    'Solicitar monitor',
    'Informe o equipamento desejado, a justificativa e quem precisa dele. O suporte avalia a requisição.',
    ['hardware'],
  ],
  [
    'email',
    'E-mail não sincroniza',
    'Verifique a conexão e reinicie o aplicativo. Informe a mensagem de erro se persistir.',
    ['email'],
  ],
  [
    'software',
    'Instalar software',
    'Consulte primeiro o portal de softwares homologados. Aplicações fora do catálogo precisam de avaliação.',
    ['software'],
  ],
  [
    'wifi',
    'Wi-Fi sem conexão',
    'Verifique o modo avião e selecione a rede corporativa. Se vários colegas estão afetados, informe o suporte.',
    ['rede'],
  ],
] as const;
const ds = await createDataSource().initialize();
try {
  await ds.transaction(async (tx) => {
    for (const [id, title, content, tags] of articles)
      await tx.query(
        'INSERT INTO articles(id,title,content,tags) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING',
        [id, title, content, [...tags]],
      );
    const samples = [
      {
        owner: demoEmployees[0]!.sub,
        title: 'Notebook lento',
        key: 'notebook-lento',
        type: 'INC',
        category: 'Hardware',
        workaround: true,
        days: 6,
        resolved: false,
      },
      {
        owner: demoEmployees[0]!.sub,
        title: 'SAP bloqueado',
        key: 'sap-bloqueado',
        type: 'INC',
        category: 'Acesso',
        workaround: true,
        days: 4,
        resolved: true,
      },
      {
        owner: demoEmployees[1]!.sub,
        title: 'Monitor adicional',
        key: 'monitor',
        type: 'REQ',
        category: 'Hardware',
        workaround: false,
        days: 1,
        resolved: false,
      },
      {
        owner: demoEmployees[2]!.sub,
        title: 'E-mail sem sincronizar',
        key: 'email',
        type: 'INC',
        category: 'E-mail',
        workaround: true,
        days: 10,
        resolved: true,
      },
    ] as const;
    for (const sample of samples) {
      const existing: { id: string }[] = await tx.query(
        "SELECT id FROM tickets WHERE owner_id=$1 AND draft->>'problemKey'=$2",
        [sample.owner, sample.key],
      );
      if (existing.length) continue;
      const draft: TicketDraft = {
        title: sample.title,
        description: 'Exemplo fictício para demonstração do service desk.',
        type: sample.type,
        category: sample.category,
        affected: sample.owner,
        problemKey: sample.key,
        impact: {
          affectedScope: 'person',
          stopped: false,
          commitmentToday: false,
          workaround: sample.workaround,
        },
      };
      const priority = classifyPriority(draft.impact);
      const reference = new Date(Date.now() - sample.days * 86_400_000);
      await tx.query(
        `INSERT INTO tickets(id,owner_id,draft,priority,status,created_at,updated_at,deadline,resolved_at) VALUES($1,$2,$3,$8,$4,$5,$5,$6,$7)`,
        [
          randomUUID(),
          sample.owner,
          draft,
          sample.resolved ? 'resolved' : 'open',
          reference,
          calculateDeadline(reference, priority),
          sample.resolved ? reference : null,
          priority,
        ],
      );
    }
  });
} finally {
  await ds.destroy();
}
