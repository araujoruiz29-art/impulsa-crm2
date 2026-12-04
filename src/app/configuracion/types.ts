export type ConfigTab =
  | "company"
  | "email"
  | "meta"
  | "ai"
  | "backup"
  | "team"
  | "vanguardia"
  | "admin";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  createdAt: string;
}

export interface AdminCompanyRow {
  id: string;
  brandName: string;
  companyName: string;
  email: string;
  phone: string;
  active: boolean;
  plan: string;
  suspendedReason: string;
  createdAt: string;
  ownerEmail: string;
  ownerName: string;
  ownerUserId: string;
  stats: {
    clientsCount: number;
    conversationsCount: number;
    quotesCount: number;
    agentsCount: number;
  };
  connections: {
    whatsapp: boolean;
    social: boolean;
    email: boolean;
    ai: boolean;
  };
}

export interface BankAccount {
  bank: string;
  accountNumber: string;
  iban: string;
}

export interface CloudSnapshotItem {
  id: string;
  workspaceId: string;
  label: string;
  trigger: string;
  createdBy: string;
  sizeKb: number;
  counts: Record<string, number>;
  createdAt: string;
}

export interface EmailAccountItem {
  id?: string;
  label: string;
  email: string;
  fromName: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  imapHost: string;
  imapPort: number;
  imapSecure: boolean;
  imapUser: string;
  imapPass: string;
  isDefault: boolean;
  active: boolean;
}
