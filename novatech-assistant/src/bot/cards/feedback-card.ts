import type { Attachment } from 'botbuilder';

export function buildFeedbackCard(queryId: string): Attachment {
  return {
    contentType: 'application/vnd.microsoft.card.adaptive',
    content: {
      type: 'AdaptiveCard',
      version: '1.5',
      body: [
        { type: 'TextBlock', text: 'Obrigado pelo feedback!', weight: 'Bolder' },
        {
          type: 'Input.Text',
          id: 'comment',
          placeholder: 'Comentário adicional (opcional)',
          isMultiline: true,
        },
      ],
      actions: [
        {
          type: 'Action.Submit',
          title: 'Enviar',
          data: { action: 'feedback-comment', queryId },
        },
      ],
    },
  };
}
