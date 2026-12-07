import type { ClientSession } from 'mongoose';
import type { ReferenceDeletionClaim } from '../types/reference-consistency.types';

export abstract class ReferenceConsistencyRepository {
   abstract withActive<T>(
      keys: readonly string[],
      work: (session: ClientSession) => Promise<T>
   ): Promise<T>;
   abstract withResolvedActive<T>(
      baseKeys: readonly string[],
      resolveKeys: () => Promise<readonly string[]>,
      work: (session: ClientSession) => Promise<T>
   ): Promise<T>;
   abstract withResourceWrite<T>(
      resourceKey: string,
      resolveReferenceKeys: () => Promise<readonly string[]>,
      work: (session: ClientSession) => Promise<T>
   ): Promise<T>;
   abstract deleteAtomic<T>(
      key: string,
      work: (session: ClientSession) => Promise<T>
   ): Promise<T>;
   abstract beginDeletion<TPayload>(
      key: string,
      prepare: () => Promise<TPayload>
   ): Promise<ReferenceDeletionClaim<TPayload>>;
   abstract finishDeletion(
      key: string,
      operationId: string,
      finalState: 'active' | 'deleted',
      work: () => Promise<void>
   ): Promise<boolean>;
}
