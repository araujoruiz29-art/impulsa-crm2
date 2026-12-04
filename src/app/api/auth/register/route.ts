import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "El registro público de nuevas empresas está deshabilitado. Contacta al administrador.",
    },
    { status: 403 }
  );
}
