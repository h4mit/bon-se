export interface MetapodEnvelope<T> {
   success: boolean;
   data: T;
}

export interface MetatiChallenge {
   challengeId: string;
   expiresIn: number;
   otpLength: number;
}
