import type { Metadata } from "next";

import { ContactForm } from "@/components/contact/ContactForm";
import { PublicArticleLayout } from "@/components/marketing/PublicArticleLayout";
import { publicPageMeta } from "@/lib/site";

export const metadata: Metadata = publicPageMeta(
  "/contact",
  "Contact",
  "Send the DeenNotes AI team a question, a problem or an idea.",
);

export default function ContactPage() {
  return (
    <PublicArticleLayout narrow>
      <h1 className="font-display text-4xl leading-tight text-accent">Send us a message</h1>
      <p className="mb-8 mt-3 leading-relaxed text-muted">
        Tell us what is working, what isn’t, or what you’d like next.
      </p>
      <ContactForm />
    </PublicArticleLayout>
  );
}
