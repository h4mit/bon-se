import { Subject } from 'rxjs';

export function createCommunicationChanges(): Subject<string> {
   return new Subject<string>();
}

export function createStreamConnections(): Map<string, Set<AbortController>> {
   return new Map<string, Set<AbortController>>();
}
