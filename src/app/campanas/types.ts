export interface MetaAdCampaignItem {
  id: string;
  name: string;
  status: string;
  effectiveStatus: string;
  objective: string;
  dailyBudget: number;
  lifetimeBudget: number;
  createdTime: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  leadsOrMessages: number;
  costPerResult?: number;
}

export interface VideoScriptResult {
  title: string;
  duration: string;
  keyword: string;
  hookTextOverlay: string;
  scenes: Array<{ time: string; shot: string; spoken: string; onScreenText: string }>;
  caption: string;
  hashtags: string;
  targetingTip: string;
}

export interface CrmMetaAttribution {
  totalLeads: number;
  metaAdsCount: number;
  facebookCount: number;
  instagramCount: number;
  hotBuyersCount: number;
  wonCount: number;
  pipelineValue: number;
  wonValue: number;
  recentLeads: Array<{
    id: string;
    company: string;
    contactName: string;
    source: string;
    stage: string;
    estimatedValue: number;
    qualificationStatus: string;
    metaCampaign: string;
    createdAt: string;
  }>;
}

export interface AdCopyVariation {
  angle: string;
  headline: string;
  primaryText: string;
  cta: string;
  targetingTip: string;
}

export interface MetaTemplate {
  id: string;
  name: string;
  language: string;
  category: string;
  bodyText: string;
  headerText: string;
  variableCount: number;
}

export interface CampaignRecord {
  id: string;
  name: string;
  templateName: string;
  templateLanguage: string;
  targetStage: string;
  targetTag: string;
  totalCount: number;
  sentCount: number;
  failedCount: number;
  skippedOptOut: number;
  createdAt: string;
}

export interface AudienceInfo {
  eligibleCount: number;
  skippedOptOut: number;
  sample: Array<{ id: string; company: string; contactName: string; phone: string; stage: string }>;
}

export interface SequenceStep {
  id: string;
  stepOrder: number;
  dayOffset: number;
  phase: string;
  title: string;
  messageText: string;
  templateName: string;
  templateLanguage: string;
}

export interface SequenceEnrollment {
  id: string;
  clientId: string;
  status: string;
  currentStepIndex: number;
  nextRunAt: string;
  lastSentAt: string | null;
  client: { id: string; company: string; contactName: string; phone: string; stage: string } | null;
}

export interface SequenceItem {
  id: string;
  name: string;
  description: string;
  active: boolean;
  steps: SequenceStep[];
  enrollments: SequenceEnrollment[];
}

export interface ClientSimple {
  id: string;
  company: string;
  contactName: string;
  phone: string;
  whatsapp: string;
  stage: string;
  optOut: boolean;
}
