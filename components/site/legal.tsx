import { ArticleBody } from "@/components/academy/article-body";
import { Notice } from "@/components/ui/surface";
import { LEGAL } from "@/lib/legal";
export const LegalPage = ({ title, content }: { title: string; content: string }) => <div className="wrap-page py-16 sm:py-24"><h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1><p className="mt-3 text-soft">Last updated {LEGAL.updated}</p><Notice tone="warning" title="Draft" className="my-8 max-w-[68ch]">This text describes how the product works today. It has not been reviewed by a lawyer yet and must be before launch.</Notice><ArticleBody content={content} /></div>;
