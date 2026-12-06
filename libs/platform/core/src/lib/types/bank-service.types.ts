export interface BankServicePlugin {
   id: string;
   titleKey: string;
   team: string;
   featureId: string;
   intentsPublished?: string[];
   intentsHandled?: string[];
}
