import Image from "next/image";
import { Reveal, RevealText } from "@/components/motion/Reveal";
import { LogoEntrance } from "@/components/motion/LogoEntrance";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background p-4"
      style={{
        paddingTop: "calc(1rem + var(--safe-top, 0px))",
        paddingBottom: "calc(1rem + var(--safe-bottom, 0px))",
      }}
    >
      {/* Halo suave del color de acento detrás del contenido */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl animate-[fadeIn_1.6s_ease-out_both]"
      />

      <div className="relative w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoEntrance>
            <Image
              src="/gstreaming.png"
              alt=""
              width={72}
              height={72}
              priority
              className="rounded-[20px] shadow-xl shadow-black/15"
            />
          </LogoEntrance>
          <RevealText
            as="h1"
            text="CRM Streaming"
            delay={0.25}
            className="text-large-title text-foreground"
          />
          <Reveal y={10} delay={0.5}>
            <p className="text-[15px] text-muted-foreground">
              Tus clientes y suscripciones, en orden.
            </p>
          </Reveal>
        </div>
        <Reveal y={36} delay={0.6}>
          {children}
        </Reveal>
      </div>
    </div>
  );
}
