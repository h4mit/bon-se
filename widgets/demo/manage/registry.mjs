import operations from '../../../libs/control/contracts/src/lib/registry-demo-services.json' with { type: 'json' };
import { sharesDefinition } from './catalog.mjs';
import { connectControl } from './control.mjs';

const labels = {
   accounts: {
      labelFa: 'حساب‌های بانکی',
      labelEn: 'Bank accounts',
      descriptionFa: 'مانده و ارز حساب‌های یک مشتری آزمایشی بن سه بانک.',
      descriptionEn:
         'Account balances and currencies for a sample Bon3 Bank customer.'
   },
   transactions: {
      labelFa: 'گردش حساب',
      labelEn: 'Account activity',
      descriptionFa:
         'واریزها و برداشت‌های یک مشتری آزمایشی در دفتر حساب مشترک پورتال‌ها.',
      descriptionEn:
         'Credits and debits from the sample customer’s shared ledger.'
   },
   pockets: {
      labelFa: 'پاکت‌های پس‌انداز نئو',
      labelEn: 'Neo savings pockets',
      descriptionFa:
         'هدف، مبلغ پس‌انداز و پیشرفت پاکت‌های یک مشتری آزمایشی نئو.',
      descriptionEn:
         'Savings goals, contributions and progress for a sample Neo customer.'
   },
   privileges: {
      labelFa: 'مزایای باشگاه اونیکس',
      labelEn: 'Onyx club privileges',
      descriptionFa:
         'مزایای باشگاه اونیکس و هزینهٔ امتیازی هر مزیت برای یک عضو آزمایشی.',
      descriptionEn:
         'Onyx membership benefits and point costs for a sample club member.'
   }
};

function checkExisting(current, expected) {
   const definition = {
      ...expected,
      microserviceKey: expected.key,
      ownerWidgetIds: [],
      status: 'active',
      refreshesSession: false
   };
   if (current.port != null || !sharesDefinition(current, definition)) {
      throw new Error(
         'Registry configuration differs; review service ' + expected.key
      );
   }
}

export async function provisionRegistry(api) {
   const pending = [];
   for (const [key, operation] of Object.entries(operations)) {
      if (!labels[operation])
         throw new Error('Unknown sample operation ' + operation);
      const definition = {
         key,
         url: 'http://127.0.0.1:4328',
         methods: ['GET'],
         ...labels[operation]
      };
      const current = await api(
         'GET',
         'admin/services/' + key,
         undefined,
         true
      );
      if (current) checkExisting(current, definition);
      else pending.push(definition);
   }
   for (const definition of pending) {
      try {
         const created = await api('POST', 'admin/services', definition);
         checkExisting(created, definition);
      } catch (error) {
         const current = await api(
            'GET',
            'admin/services/' + definition.key,
            undefined,
            true
         );
         if (!current) throw error;
         checkExisting(current, definition);
      }
   }
   return Object.keys(operations);
}

if (import.meta.main) {
   const api = await connectControl();
   try {
      const keys = await provisionRegistry(api);
      console.log('Verified registry services: ' + keys.join(', '));
   } finally {
      await api('POST', 'auth/logout', {});
   }
}
