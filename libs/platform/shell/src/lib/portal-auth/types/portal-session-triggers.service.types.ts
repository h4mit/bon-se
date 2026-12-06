/** The parts of a `cookieStore` change event this file reads. */
export interface CookieChangeEvent extends Event {
   changed?: readonly { name: string }[];
   deleted?: readonly { name: string }[];
}
