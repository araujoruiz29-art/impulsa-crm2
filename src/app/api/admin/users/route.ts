import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/workspace";
import { hashPassword } from "@/lib/password";

// Manage dedicated zero-data-access SaaS Platform Administrators (role === "PLATFORM_ADMIN")
export async function GET() {
  const guard = await requireSuperAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const admins = await prisma.user.findMany({
    where: { role: "PLATFORM_ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
  });

  return NextResponse.json({
    ok: true,
    currentRole: guard.session.role,
    currentEmail: guard.session.email,
    admins,
  });
}

export async function POST(req: NextRequest) {
  try {
    const guard = await requireSuperAdmin();
    if (!guard.ok) {
      return NextResponse.json({ error: guard.error }, { status: guard.status });
    }
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!name || !email || !email.includes("@") || password.length < 8) {
      return NextResponse.json(
        { error: "Completa nombre, correo válido y contraseña de mínimo 8 caracteres." },
        { status: 400 }
      );
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json({ error: "Ya existe un usuario registrado con ese correo." }, { status: 409 });
    }

    const admin = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        role: "PLATFORM_ADMIN",
        workspaceId: "",
        active: true,
      },
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    });

    return NextResponse.json(
      {
        ok: true,
        admin,
        message: `🛡️ Administrador SaaS "${admin.name}" (${admin.email}) creado sin acceso a datos de empresas.`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create platform admin error:", err);
    return NextResponse.json({ error: "No se pudo crear el administrador SaaS." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const guard = await requireSuperAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const body = await req.json();
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "Falta id." }, { status: 400 });

  const target = await prisma.user.findFirst({ where: { id, role: "PLATFORM_ADMIN" } });
  if (!target) return NextResponse.json({ error: "Administrador no encontrado." }, { status: 404 });

  if (body.active === false && target.id === guard.session.userId) {
    return NextResponse.json({ error: "No puedes pausar tu propia cuenta administrativa." }, { status: 400 });
  }

  const updateData: { active?: boolean; passwordHash?: string } = {};
  if (body.active !== undefined) updateData.active = Boolean(body.active);
  if (typeof body.newPassword === "string" && body.newPassword.length >= 8) {
    updateData.passwordHash = hashPassword(body.newPassword);
  }

  await prisma.user.update({ where: { id: target.id }, data: updateData });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const guard = await requireSuperAdmin();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "Falta id." }, { status: 400 });
  if (id === guard.session.userId) {
    return NextResponse.json({ error: "No puedes eliminar tu propia cuenta administrativa." }, { status: 400 });
  }
  await prisma.user.deleteMany({ where: { id, role: "PLATFORM_ADMIN" } });
  return NextResponse.json({ ok: true });
}
