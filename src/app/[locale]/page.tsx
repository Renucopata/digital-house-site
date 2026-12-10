import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { Closing } from "@/components/home/Closing";
import { Faq } from "@/components/home/Faq";
import { StructuredData } from "@/components/layout/StructuredData";
import { Story } from "@/components/story/Story";
import { hero, tr } from "@/content/home";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  // description = the hero statement (artifact copy)
  const description = `${tr(hero.statement.before, locale)}${tr(hero.statement.strong, locale)}${tr(hero.statement.after, locale)}`;
  return pageMetadata({ href: "/", locale, description });
}

/** Home (V2): the story told with the scroll (src/components/story/Story.tsx), then FAQ and the closing CTA. */
export default function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  return (
    <>
      <StructuredData />
      <Story />
      <Faq />
      <Closing />
    </>
  );
}
