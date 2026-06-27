import { ActivityHandler, TurnContext } from 'botbuilder';
import { logger } from '@/shared/logger';

export class NovaTechBot extends ActivityHandler {
  constructor() {
    super();

    this.onMessage(async (context: TurnContext) => {
      const question = context.activity.text;
      logger.info({ question }, 'Bot message received');

      // TODO: chamar QueryService e montar Adaptive Card de resposta
      await context.sendActivity('Assistente em construção. Aguarde...');
    });

    this.onMembersAdded(async (context: TurnContext) => {
      for (const member of context.activity.membersAdded ?? []) {
        if (member.id !== context.activity.recipient.id) {
          await context.sendActivity('Olá! Sou o assistente NovaTech. Como posso ajudar?');
        }
      }
    });
  }
}
