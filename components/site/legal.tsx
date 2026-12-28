import { ArticleBody } from "@/components/academy/article-body";
import { Notice } from "@/components/ui/surface";
import { LEGAL, legalComplete } from "@/lib/legal";
export const LegalPage = ({ title, content }: { title: string; content: string }) => <div className="wrap-page py-16 sm:py-24"><h1 className="display text-[clamp(38px,6vw,84px)]">{title}</h1><p className="mt-3 text-soft">Last updated {LEGAL.updated}</p>{!legalComplete() && <Notice tone="warning" title="Not ready to publish" className="my-8 max-w-[68ch]">The name, address and email of the business behind Marathon IQ still have to be added. Paid plans stay closed until they are.</Notice>}<div className="mt-8"><ArticleBody content={content} /></div></div>;
