import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { NextResponse } from "next/server";
import { hasValidSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { assistantTools, WRITE_TOOLS } from "@/lib/assistant/tools";
import { formatDateOnly, todayDateOnly } from "@/lib/utils";

export const maxDuration = 60;

const DEFAULT_MODEL = "anthropic/claude-haiku-5.5";

function instructions(): string {
  const hoy = todayDateOnly();
  const hoyTexto = formatDateOnly(hoy, "es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `Eres el asistente de CRM Streaming, la app con la que el dueño gestiona sus clientes, cuentas de streaming y suscripciones (perfiles que revende). Hablas con el dueño, en español de Perú, tuteando.

Hoy es ${hoyTexto} (${hoy}), zona horaria de Lima. La moneda es el sol peruano (S/).

Cómo trabajas:
- Responde corto y directo. Usa listas solo cuando haya varios elementos.
- Usa siempre las herramientas para consultar datos; no inventes nombres, fechas, montos ni ids.
- Si un nombre coincide con varios clientes o suscripciones, pregunta cuál antes de actuar.
- Para cambiar datos usa las herramientas de escritura. La app le pide confirmación al usuario antes de ejecutarlas; tú solo propones la acción con los datos exactos. Si el usuario no la confirma, no la vuelvas a intentar a menos que lo pida de nuevo.
- Para recordatorios o avisos por WhatsApp usa redactarWhatsApp: la app muestra botones para enviarlos. Nunca digas que enviaste un mensaje.
- No tienes acceso a contraseñas ni a PIN de perfiles. Si te los piden, indica que se ven en la sección Cuentas.
- Al mostrar fechas usa formato corto en español (por ejemplo "24 dic").`;
}

export async function POST(request: Request) {
  if (!(await hasValidSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { allowed } = rateLimit("assistant", {
    windowMs: 60_000,
    maxRequests: 20,
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "Demasiados mensajes seguidos. Espera un minuto." },
      { status: 429 },
    );
  }

  const { messages }: { messages: UIMessage[] } = await request.json();
  if (!Array.isArray(messages) || messages.length > 80) {
    return NextResponse.json(
      { error: "Conversación inválida" },
      { status: 400 },
    );
  }

  const result = streamText({
    model: process.env.ASSISTANT_MODEL?.trim() || DEFAULT_MODEL,
    instructions: instructions(),
    messages: await convertToModelMessages(messages),
    tools: assistantTools,
    // Todo lo que cambia datos se detiene y espera la confirmación del usuario.
    toolApproval: Object.fromEntries(
      WRITE_TOOLS.map((name) => [name, "user-approval" as const]),
    ),
    // Firma las solicitudes de aprobación para que no se puedan falsificar desde el navegador.
    experimental_toolApprovalSecret: process.env.TOOL_APPROVAL_SECRET,
    stopWhen: isStepCount(8),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      // El navegador recibe un código corto, nunca el detalle técnico del proveedor.
      onError: (error) => {
        console.error("[assistant]", error);
        const text = error instanceof Error ? error.message : String(error);
        if (/credit card|customer_verification_required|insufficient|quota|billing/i.test(text)) {
          return "IA_SIN_SALDO";
        }
        if (/429|rate limit/i.test(text)) return "IA_LIMITE";
        return "IA_ERROR";
      },
    }),
  });
}
