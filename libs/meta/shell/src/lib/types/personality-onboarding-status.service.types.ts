export interface PersonalityOnboardingStatus {
   required?: boolean;
   completed?: boolean;
}

export interface PersonalityStatusEnvelope {
   data: PersonalityOnboardingStatus;
}
