import { prisma } from "./prisma";

export const DEFAULT_PIPELINE_STAGES = [
  {
    key: "NUEVO",
    label: "Prospección",
    color: "bg-sky-100 text-sky-800 border-sky-200",
    dotColor: "bg-sky-500",
    probability: 15,
    sortOrder: 0,
    isWon: false,
    isLost: false,
    requiredField: "",
  },
  {
    key: "CONTACTADO",
    label: "Calificación",
    color: "bg-indigo-100 text-indigo-800 border-indigo-200",
    dotColor: "bg-indigo-500",
    probability: 30,
    sortOrder: 1,
    isWon: false,
    isLost: false,
    requiredField: "",
  },
  {
    key: "COTIZADO",
    label: "Propuesta",
    color: "bg-amber-100 text-amber-800 border-amber-200",
    dotColor: "bg-amber-500",
    probability: 55,
    sortOrder: 2,
    isWon: false,
    isLost: false,
    requiredField: "amount",
  },
  {
    key: "NEGOCIACION",
    label: "Negociación",
    color: "bg-orange-100 text-orange-800 border-orange-200",
    dotColor: "bg-orange-500",
    probability: 80,
    sortOrder: 3,
    isWon: false,
    isLost: false,
    requiredField: "expectedCloseDate",
  },
  {
    key: "GANADO",
    label: "Ganado",
    color: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dotColor: "bg-emerald-500",
    probability: 100,
    sortOrder: 4,
    isWon: true,
    isLost: false,
    requiredField: "amount",
  },
  {
    key: "PERDIDO",
    label: "Perdido",
    color: "bg-rose-100 text-rose-800 border-rose-200",
    dotColor: "bg-rose-500",
    probability: 0,
    sortOrder: 5,
    isWon: false,
    isLost: true,
    requiredField: "lostReason",
  },
] as const;

export const SLA_HOURS_BY_PRIORITY: Record<string, number> = {
  URGENTE: 4,
  ALTA: 8,
  MEDIA: 24,
  BAJA: 48,
};

export async function ensureWorkspacePipelineStages(workspaceId: string) {
  const existing = await prisma.pipelineStage.findMany({
    where: { workspaceId, active: true },
    orderBy: { sortOrder: "asc" },
  });
  if (existing.length > 0) return existing;

  for (const st of DEFAULT_PIPELINE_STAGES) {
    await prisma.pipelineStage.upsert({
      where: { workspaceId_key: { workspaceId, key: st.key } },
      update: {},
      create: {
        workspaceId,
        key: st.key,
        label: st.label,
        color: st.color,
        dotColor: st.dotColor,
        probability: st.probability,
        sortOrder: st.sortOrder,
        isWon: st.isWon,
        isLost: st.isLost,
        requiredField: st.requiredField,
        active: true,
      },
    });
  }

  return prisma.pipelineStage.findMany({
    where: { workspaceId, active: true },
    orderBy: { sortOrder: "asc" },
  });
}

export function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function computeSlaDueDate(priority: string, customHours?: number): { slaHours: number; slaDueAt: Date } {
  const slaHours =
    typeof customHours === "number" && Number.isFinite(customHours) && customHours > 0
      ? Math.round(customHours)
      : SLA_HOURS_BY_PRIORITY[priority.toUpperCase()] ?? 24;
  const slaDueAt = new Date(Date.now() + slaHours * 60 * 60 * 1000);
  return { slaHours, slaDueAt };
}

export function renderTemplateVariables(
  template: string,
  vars: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = vars[key];
    return val === undefined || val === null ? "" : String(val);
  });
}

export function extractTemplateVariables(text: string): string[] {
  const matches = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    matches.add(m[1]);
  }
  return Array.from(matches);
}
