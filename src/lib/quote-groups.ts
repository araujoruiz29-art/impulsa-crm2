export interface GroupableQuote {
  id: string;
  number: number;
  clientId: string | null;
  clientCode: string;
  clientCompany: string;
  clientContact: string;
  clientAddress: string;
  clientPhone: string;
  clientEmail: string;
  currency: string;
  total: number;
  status: string;
}

export interface QuoteClientGroup<T extends GroupableQuote = GroupableQuote> {
  key: string;
  clientId: string | null;
  clientCode: string;
  clientCompany: string;
  clientContact: string;
  clientAddress: string;
  clientPhone: string;
  clientEmail: string;
  quotes: T[];
  latestNumber: number;
  totalsByCurrency: Record<string, number>;
  approvedCount: number;
}

/**
 * Groups proforma quotes by CRM client (clientId when linked, otherwise normalized
 * company/contact name) ordered by most recent quote number descending.
 */
export function groupQuotesByClient<T extends GroupableQuote>(
  quotes: T[]
): QuoteClientGroup<T>[] {
  const map = new Map<string, QuoteClientGroup<T>>();

  for (const qt of quotes) {
    const cleanCompany = (qt.clientCompany || "Cliente General").trim() || "Cliente General";
    const key = qt.clientId
      ? `client:${qt.clientId}`
      : `name:${cleanCompany.toLowerCase()}`;

    let group = map.get(key);
    if (!group) {
      group = {
        key,
        clientId: qt.clientId || null,
        clientCode: qt.clientCode || "",
        clientCompany: cleanCompany,
        clientContact: qt.clientContact || "",
        clientAddress: qt.clientAddress || "",
        clientPhone: qt.clientPhone || "",
        clientEmail: qt.clientEmail || "",
        quotes: [],
        latestNumber: qt.number,
        totalsByCurrency: {},
        approvedCount: 0,
      };
      map.set(key, group);
    }

    group.quotes.push(qt);
    if (qt.number > group.latestNumber) group.latestNumber = qt.number;
    if (!group.clientContact && qt.clientContact) group.clientContact = qt.clientContact;
    if (!group.clientPhone && qt.clientPhone) group.clientPhone = qt.clientPhone;
    if (!group.clientEmail && qt.clientEmail) group.clientEmail = qt.clientEmail;
    if (!group.clientAddress && qt.clientAddress) group.clientAddress = qt.clientAddress;
    if (!group.clientCode && qt.clientCode) group.clientCode = qt.clientCode;

    const curr = qt.currency || "CRC";
    group.totalsByCurrency[curr] = Number(
      ((group.totalsByCurrency[curr] || 0) + (Number(qt.total) || 0)).toFixed(2)
    );
    if (qt.status === "APROBADA") {
      group.approvedCount += 1;
    }
  }

  return Array.from(map.values()).sort((a, b) => b.latestNumber - a.latestNumber);
}
