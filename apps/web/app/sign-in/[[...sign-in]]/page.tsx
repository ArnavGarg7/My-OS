import { getEnv } from "@/server/env";
import { AuthSignIn } from "@/lib/identity";

export const metadata = { title: "Sign in" };

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <main className="bg-base flex min-h-dvh items-center justify-center p-4">
      <AuthSignIn accessCode={Boolean(getEnv().MYOS_REVIEW_CODE)} />
    </main>
  );
}
