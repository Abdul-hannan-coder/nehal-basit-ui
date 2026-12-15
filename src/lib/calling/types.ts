export type TzKey = "Eastern" | "Central" | "Mountain" | "Pacific";
export type ClassKey = "Class 1" | "Class 2" | "Class 3" | "Class 4" | "Class 5";
export type ScriptAudience = "gatekeeper" | "dm" | "voicemail";
export type ScriptTrack = "offer" | "treatment";
export type ScheduleMode = "both" | "day" | "time";

export interface Prospect {
  ref: string;
  businessName: string;
  phone: string;
  className: ClassKey;
  website: string;
  trafficDisplay: string;
  trafficNum: number | null;
  gmbReviews: string;
  gmbLink: string;
  treatmentsList: string[];
  offersList: string[];
  offerAvailable: string;
  crm: string;
  city: string;
  timeZone: TzKey;
  founder: string;
  decisionMaker: string;
  designation: string;
  stage: string;
  saturdaySunday: string;
  openingHoursFull: string;
  neighborhood: string;
  branchCount: string;
  bounceRate: string;
  bestSolution: string;
  sdrNotes: string;
  bestArea: string;
  bestTraffic: string;
  bestInCity: string;
  opportunityName: string;
  trafficSource: string;
  pipeline: string;
  state: string;
  postalCode: string;
  founderTitle: string;
  dmEmail: string;
  primaryEmail: string;
  /** From the sheet, or a search link when the sheet cell is blank. */
  metaAdsLink: string;
  metaAdsFromSheet: boolean;
  googleAdsLink: string;
  googleAdsFromSheet: boolean;
  coldCallOpener: string;
  /** Every column from the sheet row, so nothing is ever hidden. */
  raw: Record<string, string>;
}

export interface PktNow {
  dayIndex: number;
  dayName: string;
  minutesOfDay: number;
  formatted: string;
}

export interface PktSim {
  enabled: boolean;
  dayName: string;
  minutes: number;
}

export interface ScheduleEval {
  dayMatch: boolean;
  timeMatch: boolean;
  localSummary: string;
  reason: string;
}

export interface ScriptCard {
  id: string;
  step: string;
  tonality: string;
  text: string;
}

export type ScriptsByClass = Record<ClassKey, Record<ScriptAudience, Record<ScriptTrack, ScriptCard[]>>>;

export interface ClassMeta {
  label: string;
  summary: string;
  description: string;
}

export const SCRIPT_VAR_KEYS = [
  "dm_name",
  "clinic_name",
  "offer_name",
  "treatment_name",
  "treatment_2",
  "locality",
  "city_name",
  "monthly_traffic",
  "top_performer",
  "callback_time",
  "slot_2",
  "sdr_name",
  "caller_origin",
  "channels",
] as const;

export type ScriptVarKey = (typeof SCRIPT_VAR_KEYS)[number];
export type ScriptVars = Record<ScriptVarKey, string>;

export const CLASS_KEYS: ClassKey[] = ["Class 1", "Class 2", "Class 3", "Class 4", "Class 5"];
