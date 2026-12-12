export interface AboutMeCard {
  label: string;
  title: string;
  detail: string;
}

export interface AboutMeData {
  eyebrow: string;
  title: string;
  intro: string;
  cards: AboutMeCard[];
}

export interface ArchitectureDeepDive {
  id: string;
  code: string;
  title: string;
  domain: string;
  problem: string;
  designDecision: string;
  invariants: string[];
  outcome: string;
}

export interface RoleFitTrack {
  title: string;
  fit: string;
  talkingPoints: string[];
}

export interface PrivateInsiderContent {
  contact?: {
    email: string;
  };
  aboutMe: AboutMeData;
  adrs: ArchitectureDeepDive[];
  roleFitTracks: RoleFitTrack[];
  whiteboardTopics: string[];
}
