import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Eliminación de Datos de Usuario — Impulsa CRM",
  description:
    "Instrucciones oficiales para desconectar integraciones de Meta y solicitar la eliminación completa de datos en Impulsa CRM.",
};

export default function EliminacionDatosPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-sm p-8 sm:p-10 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-center gap-3">
            <Image
              src="/brand/impulsa-symbol.svg"
              alt="Impulsa CRM"
              width={40}
              height={40}
              priority
              className="w-10 h-10 object-contain"
            />
            <div>
              <h1 className="text-2xl font-bold text-[#22115d] tracking-tight">
                Eliminación de Datos de Usuario
              </h1>
              <p className="text-xs text-slate-500">
                Impulsa CRM · Cumplimiento de Plataforma Meta
              </p>
            </div>
          </div>
          <Link
            href="/privacidad"
            className="text-xs font-semibold text-[#22115d] hover:underline"
          >
            Ver Política de Privacidad →
          </Link>
        </div>

        <p className="text-sm leading-relaxed text-slate-600">
          En <strong>Impulsa CRM</strong> respetamos el control total sobre tu información y la de
          tu empresa. Puedes desconectar tus cuentas de Facebook, Instagram o WhatsApp Business y
          solicitar la eliminación permanente de todos los datos asociados en cualquier momento.
        </p>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600">
          <h2 className="text-base font-bold text-slate-900">
            Opción 1 — Revocar el acceso desde Facebook (inmediato)
          </h2>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              Inicia sesión en tu cuenta de Facebook y abre{" "}
              <strong>Configuración y privacidad → Configuración</strong>.
            </li>
            <li>
              Entra a <strong>Integraciones comerciales (Business Integrations)</strong>.
            </li>
            <li>
              Busca <strong>Impulsa CRM</strong> en la lista de aplicaciones conectadas y haz clic
              en <strong>Eliminar</strong> para revocar los tokens y permisos de inmediato.
            </li>
          </ol>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600">
          <h2 className="text-base font-bold text-slate-900">
            Opción 2 — Eliminar conversaciones o tu empresa completa en Impulsa CRM
          </h2>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              Desde el CRM puedes eliminar contactos o conversaciones individuales directamente en{" "}
              <strong>Leads y Contactos</strong> y <strong>Conversaciones</strong>.
            </li>
            <li>
              Para eliminar permanentemente toda la empresa, tokens de Meta, mensajes, archivos,
              proformas y usuarios asociados, solicita la baja definitiva al administrador de la
              plataforma desde tu correo registrado indicando el nombre de tu empresa.
            </li>
          </ol>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600 rounded-2xl bg-indigo-50/70 border border-indigo-100 p-4">
          <h2 className="text-sm font-bold text-[#22115d]">Plazo de eliminación</h2>
          <p className="text-xs text-slate-700 leading-relaxed">
            Una vez recibida y verificada tu solicitud de eliminación total, todos los registros de
            tu espacio de trabajo (mensajes, contactos, tokens de acceso, webhooks y configuraciones)
            se borran de forma irreversible de nuestra base de datos en un plazo máximo de{" "}
            <strong>72 horas hábiles</strong>.
          </p>
        </section>
      </div>
    </div>
  );
}
