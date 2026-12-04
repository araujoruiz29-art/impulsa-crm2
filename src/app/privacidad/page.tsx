import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Política de Privacidad — Impulsa CRM",
  description:
    "Política de Privacidad y tratamiento de datos de Impulsa CRM para integraciones con Meta (WhatsApp Business, Facebook Messenger e Instagram Direct).",
};

export default function PrivacidadPage() {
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
                Política de Privacidad
              </h1>
              <p className="text-xs text-slate-500">
                Impulsa CRM · Última actualización: 2026
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="text-xs font-semibold text-[#22115d] hover:underline"
          >
            Ir al CRM →
          </Link>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600">
          <h2 className="text-base font-bold text-slate-900">1. Quiénes somos</h2>
          <p>
            <strong>Impulsa CRM</strong> es una plataforma multiempresa de gestión de clientes,
            mensajería omnicanal y proformas diseñada para que cada empresa administre sus
            conversaciones comerciales de forma 100% privada y aislada.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600">
          <h2 className="text-base font-bold text-slate-900">
            2. Datos que recopilamos a través de Meta (WhatsApp, Messenger e Instagram)
          </h2>
          <p>
            Cuando el administrador de una empresa conecta voluntariamente sus canales oficiales
            mediante <strong>Facebook Login for Business / Meta Cloud API</strong>, Impulsa CRM
            procesa únicamente los datos autorizados para operar la atención al cliente:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              Identificadores técnicos de la Página de Facebook, cuenta de Instagram Profesional y
              cuenta de WhatsApp Business (WABA y número de teléfono comercial).
            </li>
            <li>
              Mensajes entrantes y salientes, comentarios en publicaciones/Reels, formularios de
              Meta Lead Ads y archivos adjuntos enviados por clientes a los canales conectados de la
              empresa.
            </li>
            <li>
              Nombre de perfil público, número de teléfono o identificador de usuario proporcionado
              por las APIs oficiales de Meta para mantener el hilo de conversación en el CRM.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600">
          <h2 className="text-base font-bold text-slate-900">3. Uso de la información</h2>
          <p>La información recopilada se utiliza exclusivamente para:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Recibir y responder mensajes de clientes en la Bandeja Omnicanal de la empresa.</li>
            <li>Gestionar contactos, oportunidades de venta, proformas PDF y tickets de soporte.</li>
            <li>
              Asistir en borradores o respuestas automatizadas configuradas expresamente por cada
              empresa.
            </li>
          </ul>
          <p>
            <strong>Nunca vendemos, alquilamos ni compartimos</strong> datos de clientes ni
            mensajes entre empresas o con terceros para publicidad.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600">
          <h2 className="text-base font-bold text-slate-900">
            4. Aislamiento multiempresa y seguridad
          </h2>
          <p>
            Cada empresa opera en un espacio de trabajo lógicamente aislado. Las comunicaciones se
            transmiten mediante HTTPS/TLS, las sesiones utilizan firmas criptográficas HMAC-SHA256 y
            los webhooks de Meta verifican firma <code>X-Hub-Signature-256</code> y pertenencia
            estricta al espacio de trabajo conectado.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600">
          <h2 className="text-base font-bold text-slate-900">
            5. Retención y eliminación de datos
          </h2>
          <p>
            Los datos se conservan únicamente mientras la empresa mantenga su cuenta activa en
            Impulsa CRM. Cualquier empresa o usuario final puede solicitar la revocación de acceso y
            eliminación total de sus datos siguiendo las instrucciones en nuestra página de{" "}
            <Link href="/eliminacion-datos" className="text-[#0070C0] font-semibold underline">
              Eliminación de Datos
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-600 border-t border-slate-100 pt-5">
          <h2 className="text-base font-bold text-slate-900">6. Contacto</h2>
          <p>
            Para consultas sobre privacidad o ejercicio de derechos sobre tus datos, contáctanos a
            través del administrador de tu cuenta o al correo de soporte de Impulsa CRM.
          </p>
        </section>
      </div>
    </div>
  );
}
