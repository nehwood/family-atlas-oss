export type EvidenceGrade = "established" | "provisional" | "lead" | "conflicted";

export type RelationshipType =
  | "parent_child"
  | "adopted_parent_child"
  | "spouse"
  | "engaged";

export interface AtlasPlace {
  id: string;
  slug: string;
  name: string;
  historicalName?: string;
  regionState?: string;
  country: string;
  latitude: number;
  longitude: number;
  eraNotes?: string;
}

export interface AtlasPerson {
  id: string;
  gedcomId: string;
  givenName: string;
  middleName?: string;
  surname: string;
  maidenName?: string;
  sex: "M" | "F" | "U";
  isLiving: boolean;
  birthDate?: string;
  birthYear?: number;
  birthPlaceId?: string;
  deathDate?: string;
  deathYear?: number;
  deathPlaceId?: string;
  primaryBranch: string;
  occupation?: string;
  bioSummary?: string;
  evidenceGrade: EvidenceGrade;
  generation: number; // 0 = youngest living focal generation, positive = ancestors
}

export interface AtlasRelationship {
  id: string;
  type: RelationshipType;
  personAId: string;
  personBId: string;
  startYear?: number;
  evidenceGrade: EvidenceGrade;
  notes?: string;
}

export interface AtlasSource {
  id: string;
  title: string;
  repository: string;
  sourceTier:
    | "primary_record"
    | "family_artifact"
    | "firsthand_family"
    | "published_history"
    | "secondary_lead";
  url?: string;
  notes?: string;
}

export interface AtlasDataset {
  familyName: string;
  tagline: string;
  focalPersonId: string;
  places: AtlasPlace[];
  persons: AtlasPerson[];
  relationships: AtlasRelationship[];
  sources: AtlasSource[];
}

export interface EncryptedVaultRecord {
  id: string;
  title: string;
  category:
    | "will_copy"
    | "deed_copy"
    | "trust_copy"
    | "insurance"
    | "executor_guide"
    | "personal_letter"
    | "time_capsule_media"
    | "safe_locator";
  physicalOriginalLocation: string;
  ciphertextB64: string;
  ivB64: string;
  saltB64: string;
  kdfIterations: number;
  keyFingerprint: string;
  unlockAt?: string;
  createdAt: string;
}
