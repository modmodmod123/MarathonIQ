"use client";
import { useEffect } from "react";
import { countSignupVisit } from "@/actions/report";
/** Runs only when the page is really opened, not when a link to it is preloaded. */
export function CountVisit() { useEffect(() => { countSignupVisit().catch(() => {}); }, []); return null; }
