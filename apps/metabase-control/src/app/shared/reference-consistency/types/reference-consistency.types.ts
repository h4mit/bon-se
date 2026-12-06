export type ReferenceResourceState = 'active' | 'deleting' | 'deleted';

export interface ReferenceDeletionClaim<TPayload> {
   owner: boolean;
   completed: boolean;
   operationId: string;
   payload: TPayload;
}
