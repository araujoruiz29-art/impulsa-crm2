export interface Msg {
  id: string;
  direction: string;
  senderName: string;
  senderRole: string;
  subject: string;
  body: string;
  attachmentName: string;
  attachmentUrl: string;
  status: string;
  createdAt: string;
}

export interface Conv {
  id: string;
  channel: string;
  externalId: string;
  accountEmail?: string;
  subject: string;
  status: string;
  aiEnabled: boolean;
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
  client?: {
    id: string;
    company: string;
    contactName: string;
    phone: string;
    email: string;
    assignedTo: string;
    stage: string;
    contactType?: string;
    qualificationScore?: number;
    qualificationStatus?: string;
  } | null;
  messages: Msg[];
}

export interface EmailAccTab {
  id: string;
  label: string;
  email: string;
  isDefault: boolean;
  active: boolean;
}

export interface InboxTabDef {
  id: string;
  label: string;
  kind: "ALL" | "CHANNEL" | "EMAIL_ACCOUNT";
  channel?: string;
  accountEmail?: string;
  isDefaultEmail?: boolean;
}

export interface MetaTemplateOpt {
  id: string;
  name: string;
  language: string;
  category: string;
  bodyText: string;
  headerText: string;
  variableCount: number;
}

export interface QuickReplyItem {
  id: string;
  cmd: string;
  label: string;
  text: string;
}

export function getWhatsAppWindowInfo(conv: Conv): {
  status: "open" | "expiring" | "closed";
  label: string;
  shortLabel: string;
} {
  const inbound = [...(conv.messages || [])]
    .reverse()
    .find((m) => m.direction === "INBOUND");
  if (!inbound) {
    return {
      status: "closed",
      label: "Sin mensaje del cliente · Usar Plantilla Meta",
      shortLabel: "24h cerrada",
    };
  }
  const elapsedMs = Date.now() - new Date(inbound.createdAt).getTime();
  const remainingMs = 24 * 60 * 60 * 1000 - elapsedMs;
  if (remainingMs <= 0) {
    return {
      status: "closed",
      label: "Ventana 24h cerrada · Usar Plantilla Meta",
      shortLabel: "24h cerrada",
    };
  }
  const hrs = Math.floor(remainingMs / (60 * 60 * 1000));
  const mins = Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000));
  if (hrs < 4) {
    return {
      status: "expiring",
      label: `Por vencer: quedan ${hrs}h ${mins}m`,
      shortLabel: `⚠️ ${hrs}h ${mins}m`,
    };
  }
  return {
    status: "open",
    label: `Ventana 24h: quedan ${hrs}h ${mins}m`,
    shortLabel: `${hrs}h`,
  };
}

export function formatTimeCR(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit", hour12: false });
}
