"use client";
import { useEffect } from "react";
import { reportError } from "@/actions/report";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/surface";
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error.digest).catch(() => {}); }, [error]);
  return <Notice role="alert" tone="error" title="This page could not load" action={<><Button size="sm" onClick={reset}>Try again</Button><Button size="sm" variant="secondary" asChild><a href="/app/dashboard">Go to dashboard</a></Button></>}>Your data is safe. This is usually a brief connection problem.{error.digest && <> Reference: {error.digest}</>}</Notice>;
}
