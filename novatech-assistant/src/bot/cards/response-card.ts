import type { Attachment } from 'botbuilder';
import type { QueryResponse } from '@/shared/types';

export function buildResponseCard(response: QueryResponse): Attachment {
  return {
    contentType: 'application/vnd.microsoft.card.adaptive',
    content: {
      type: 'AdaptiveCard',
      version: '1.5',
      body: [
        { type: 'TextBlock', text: response.answer, wrap: true },
        {
          type: 'FactSet',
          facts: [
            { title: 'Fonte', value: response.source_document },
            { title: 'Confiança', value: response.confidence },
          ],
        },
        ...(response.warning
          ? [{ type: 'TextBlock', text: `⚠️ ${response.warning}`, color: 'Warning', wrap: true }]
          : []),
      ],
      actions: [
        { type: 'Action.Submit', title: '✓ Correto', data: { action: 'feedback', isCorrect: true } },
        { type: 'Action.Submit', title: '✗ Incorreto', data: { action: 'feedback', isCorrect: false } },
      ],
    },
  };
}
