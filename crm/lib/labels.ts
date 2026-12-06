export const STAGES = [
  "new_lead",
  "contacted",
  "discovery_booked",
  "audit_qualified",
  "proposal_sent",
  "won",
  "lost",
] as const;

export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: Stage[] = [
  "new_lead",
  "contacted",
  "discovery_booked",
  "audit_qualified",
  "proposal_sent",
];

export const STAGE_LABEL: Record<Stage, string> = {
  new_lead: "New lead",
  contacted: "Contacted",
  discovery_booked: "Discovery booked",
  audit_qualified: "Audit qualified",
  proposal_sent: "Proposal sent",
  won: "Won",
  lost: "Lost",
};

export const PACKAGES = ["Launch", "Grow", "Scale", "unknown"] as const;
export type PackageIntent = (typeof PACKAGES)[number];

export const PACKAGE_LABEL: Record<PackageIntent, string> = {
  Launch: "Launch",
  Grow: "Grow",
  Scale: "Scale",
  unknown: "Unknown",
};

export const REGIONS = ["US", "CA"] as const;
export type Region = (typeof REGIONS)[number];

export const REGION_LABEL: Record<Region, string> = {
  US: "United States",
  CA: "Canada",
};

export const ROLES = ["admin", "closer", "setter", "ops"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  closer: "Closer",
  setter: "Setter",
  ops: "Ops",
};

export const CLIENT_STATUSES = ["lead", "onboarding", "active", "paused", "churned"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export const CLIENT_STATUS_LABEL: Record<ClientStatus, string> = {
  lead: "Lead",
  onboarding: "Onboarding",
  active: "Active",
  paused: "Paused",
  churned: "Churned",
};

export const LEAD_STATUSES = ["queued", "delivered", "viewed", "contacted", "invalid", "returned"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  queued: "Queued",
  delivered: "Delivered",
  viewed: "Viewed",
  contacted: "Contacted",
  invalid: "Invalid",
  returned: "Returned",
};

export const ACTIVITY_TYPES = ["note", "call", "email", "meeting", "form"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const COMPOSER_TYPES = ["note", "call", "email", "meeting"] as const;
export type ComposerType = (typeof COMPOSER_TYPES)[number];

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  meeting: "Meeting",
  form: "Form",
};

export function isStage(value: string): value is Stage {
  return (STAGES as readonly string[]).includes(value);
}
