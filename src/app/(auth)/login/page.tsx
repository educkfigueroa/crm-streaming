"use client";

import { useActionState } from "react";
import { signIn } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Lock } from "lucide-react";

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(signIn, null);

  return (
    <Card className="rounded-3xl">
      <CardHeader className="text-center">
        <div className="flex justify-center mb-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Lock className="h-5 w-5 text-primary" strokeWidth={1.8} />
          </div>
        </div>
        <CardTitle className="text-headline text-foreground">
          Ingresa tu PIN
        </CardTitle>
        <CardDescription className="text-footnote text-muted-foreground">
          6 dígitos
        </CardDescription>
      </CardHeader>
      <form action={formAction}>
        <CardContent className="space-y-4">
          {state?.error && (
            <div
              role="alert"
              className="animate-[shake_0.4s_ease-in-out] rounded-xl bg-red-500/10 p-3 text-center text-sm text-red-600 dark:text-red-400"
            >
              {state.error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="pin" className="sr-only">
              PIN
            </Label>
            <Input
              id="pin"
              name="pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]*"
              placeholder="••••••"
              required
              autoFocus
              className="h-14 text-center font-mono text-2xl tracking-[0.5em] text-foreground placeholder:text-muted-foreground"
            />
          </div>
        </CardContent>

        <CardFooter>
          <Button
            type="submit"
            className="h-12 w-full rounded-xl text-base"
            disabled={isPending}
          >
            {isPending ? "Ingresando..." : "Ingresar"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
