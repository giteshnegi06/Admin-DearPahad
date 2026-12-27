import type { FormEvent } from "react";
import { api } from "../app/api";
import { signedIn } from "../app/session";
import { useAppDispatch } from "../app/store";
import { Button, Field, Input } from "../components/ui";
import { problemOf } from "../lib/format";

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const [login, { isLoading, error }] = api.useLoginMutation();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const { data: session } = await login({ login: String(data.get("login")).trim(), password: String(data.get("password")) });
    if (session) dispatch(signedIn(session));
  };
  return (
    <main className="flex min-h-dvh items-center justify-center bg-forest bg-[url(/peaks.webp)] bg-cover bg-center p-4">
      <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4 glass rounded-[28px] p-7">
        <img src="/logo-primary-hd.svg" alt="Dear Pahad" className="mb-1 h-11 self-start" />
        <h1 className="font-serif text-3xl leading-tight font-semibold">Sign in to the admin panel</h1>
        <Field label="Username or email">
          <Input name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
        </Field>
        <Field label="Password">
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
        {error && (
          <p role="alert" className="font-semibold text-rust">
            {problemOf(error)}
          </p>
        )}
        <Button type="submit" look="primary" busy={isLoading} className="h-11">
          Sign in
        </Button>
        <p className="text-xs">Forgot your password? Another admin can make a new one under Settings, Staff.</p>
      </form>
    </main>
  );
}
