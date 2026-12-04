import { prisma } from "./prisma";
import { formatMoney, normalizeCRPhone } from "./format";

export async function buildClientMemoryContext(params: {
  workspaceId: string;
  clientId?: string;
  clientPhone?: string;
  excludeConversationId?: string;
}): Promise<string> {
  const { workspaceId } = params;
  let clientId = params.clientId || "";

  if (!clientId && params.clientPhone) {
    const cleanPhone = normalizeCRPhone(params.clientPhone);
    const tail8 = cleanPhone.slice(-8);
    if (tail8.length >= 8) {
      const found = await prisma.client.findFirst({
        where: {
          workspaceId,
          OR: [
            { whatsapp: { contains: tail8 } },
            { phone: { contains: tail8 } },
          ],
        },
        select: { id: true },
      });
      if (found) clientId = found.id;
    }
  }

  if (!clientId) return "";

  const client = await prisma.client.findFirst({
    where: { id: clientId, workspaceId },
    select: {
      id: true,
      company: true,
      contactName: true,
      phone: true,
      whatsapp: true,
      email: true,
      address: true,
      stage: true,
      tags: true,
      estimatedValue: true,
      qualificationStatus: true,
      qualificationScore: true,
      notes: true,
      assignedTo: true,
    },
  });

  if (!client) return "";

  const [quotes, bookings, activities, otherConvs] = await Promise.all([
    prisma.quote.findMany({
      where: { workspaceId, clientId: client.id },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: {
        number: true,
        jobTitle: true,
        status: true,
        currency: true,
        total: true,
        paidAmount: true,
        issueDate: true,
      },
    }),
    prisma.booking.findMany({
      where: { workspaceId, clientId: client.id, status: { not: "CANCELADA" } },
      orderBy: { startsAt: "desc" },
      take: 3,
      select: {
        serviceName: true,
        startsAt: true,
        status: true,
      },
    }),
    prisma.activity.findMany({
      where: { workspaceId, clientId: client.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        type: true,
        title: true,
        description: true,
        createdAt: true,
      },
    }),
    prisma.conversation.findMany({
      where: {
        workspaceId,
        clientId: client.id,
        ...(params.excludeConversationId ? { id: { not: params.excludeConversationId } } : {}),
      },
      orderBy: { lastMessageAt: "desc" },
      take: 2,
      select: {
        channel: true,
        lastMessagePreview: true,
        lastMessageAt: true,
      },
    }),
  ]);

  const lines: string[] = [
    `MEMORIA PERSISTENTE DEL CLIENTE (LARGO PLAZO):`,
    `- Cliente: ${client.contactName || client.company}${client.company && client.contactName && client.company !== client.contactName ? ` (${client.company})` : ""}`,
    `- Etapa en Embudo: ${client.stage} | Calificación: ${client.qualificationStatus} (${client.qualificationScore}/100)`,
  ];

  if (client.tags) lines.push(`- Etiquetas / Intereses: ${client.tags}`);
  if (client.email) lines.push(`- Correo registrado: ${client.email}`);
  if (client.address) lines.push(`- Dirección registrada: ${client.address}`);
  if (client.notes && client.notes.trim()) {
    lines.push(`- Notas y memoria acumulada:\n${client.notes.trim().slice(0, 1200)}`);
  }

  if (quotes.length > 0) {
    lines.push(
      `- Últimas proformas:\n` +
        quotes
          .map((q) => {
            const curr = q.currency === "USD" ? "USD" : "CRC";
            const bal = Math.max(0, q.total - q.paidAmount);
            return `  • #${q.number} (${q.status}) ${q.jobTitle || ""} — Total: ${formatMoney(q.total, curr)} | Saldo: ${formatMoney(bal, curr)}`;
          })
          .join("\n")
    );
  }

  if (bookings.length > 0) {
    lines.push(
      `- Citas recientes:\n` +
        bookings
          .map((b) => {
            const dt = b.startsAt.toLocaleString("es-CR", {
              dateStyle: "short",
              timeStyle: "short",
              timeZone: "America/Costa_Rica",
            });
            return `  • ${dt} — ${b.serviceName} (${b.status})`;
          })
          .join("\n")
    );
  }

  if (activities.length > 0) {
    lines.push(
      `- Actividades / Seguimientos recientes:\n` +
        activities
          .map((a) => `  • [${a.type}] ${a.title}${a.description ? `: ${a.description.slice(0, 120)}` : ""}`)
          .join("\n")
    );
  }

  if (otherConvs.length > 0) {
    lines.push(
      `- Otros canales recientes:\n` +
        otherConvs
          .map((c) => `  • ${c.channel}: "${c.lastMessagePreview.slice(0, 110)}"`)
          .join("\n")
    );
  }

  return lines.join("\n");
}

export async function appendClientMemoryFact(params: {
  workspaceId: string;
  clientId?: string;
  fact: string;
  dryRun?: boolean;
}): Promise<{ ok: boolean; summary: string; dryRun?: boolean }> {
  const cleanFact = params.fact.replace(/\s+/g, " ").trim().slice(0, 260);
  if (!cleanFact) {
    return { ok: false, summary: "Dato de memoria vacío." };
  }
  if (params.dryRun) {
    return {
      ok: true,
      dryRun: true,
      summary: `[Simulación] Memoria preparada: "${cleanFact}" (no guardada en BD).`,
    };
  }
  if (!params.clientId) {
    return {
      ok: false,
      summary: "No hay un cliente vinculado en BD para guardar esta memoria.",
    };
  }

  const client = await prisma.client.findFirst({
    where: { id: params.clientId, workspaceId: params.workspaceId },
    select: { id: true, notes: true },
  });
  if (!client) {
    return { ok: false, summary: "Cliente no encontrado en esta empresa." };
  }

  const existing = (client.notes || "").trim();
  if (existing.toLowerCase().includes(cleanFact.toLowerCase())) {
    return { ok: true, summary: `Memoria ya registrada previamente: "${cleanFact}".` };
  }

  const stamp = new Date().toLocaleDateString("es-CR", { timeZone: "America/Costa_Rica" });
  const entry = `• [Memoria IA ${stamp}] ${cleanFact}`;
  const updatedNotes = existing ? `${existing}\n${entry}`.slice(-3500) : entry;

  await prisma.client.update({
    where: { id: client.id },
    data: { notes: updatedNotes },
  });

  return { ok: true, summary: `Memoria guardada en ficha del cliente: "${cleanFact}".` };
}
