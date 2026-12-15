"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    router.replace("/calling");
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-sm flex-col justify-center gap-6 px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <Image src="/brand/logo.png" alt="Ads That Converts" width={1271} height={457} priority className="h-12 w-auto" />
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Sign in to SDR Console</h1>
          <p className="text-sm text-muted">Use the email and password your team gave you.</p>
        </div>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-[0_15px_32px_-10px_#1e548536]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email}
            onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="current-password" required value={password}
            onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </main>
  );
}
