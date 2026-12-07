export interface Account {
   id: string;
   title: string;
   balance: number;
   currency: 'IRR';
   last4: string;
}

export interface BankHost {
   request(options: {
      serviceKey: string;
      version: string;
      path: string;
      method: 'GET';
   }): Promise<{ accounts: Account[] }>;
}

export interface BankRuntime {
   version: string;
   registerWidget(
      id: string,
      tag: string,
      component: unknown,
      config: object
   ): Promise<void>;
}
