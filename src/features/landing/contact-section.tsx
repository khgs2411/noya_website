import { Mail, MapPin, Phone } from "lucide-react";
import { useTranslation } from "react-i18next";

import { ContactLine, ContactLink } from "@/components/site/contact-line";
import { PillLink } from "@/components/site/pill-link";
import { ScrollReveal } from "@/components/site/scroll-reveal";
import { InstagramIcon, TikTokIcon } from "@/components/site/social-icons";
import { termsPath } from "@/content/site-content";

export function ContactSection() {
  const { t } = useTranslation();

  return (
    <footer
      id="contact"
      className="mx-auto max-w-6xl px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 sm:px-8 md:pb-8"
    >
      <ScrollReveal>
        <div className="relative grid gap-8 rounded-[1.35rem] border border-blush/55 bg-card/80 p-6 pb-8 md:grid-cols-[1fr_1fr] md:overflow-hidden">
          <div className="floral-mark floral-mark-start" aria-hidden="true" />
          <div>
            <h2 className="font-serif text-4xl">{t("contact.title")}</h2>
            <p className="mt-2 max-w-sm text-sm leading-5 text-foreground/62">
              {t("contact.body")}
            </p>
            <PillLink href="mailto:noyas2703@gmail.com" className="mt-4 max-w-52">
              {t("contact.cta")}
            </PillLink>
          </div>
          <div className="relative z-10 grid gap-4 text-sm text-foreground/74">
            <ContactLine icon={<Mail />} text="noyas2703@gmail.com" />
            <ContactLink
              href="tel:0536237331"
              icon={<Phone />}
              text="053-623-7331"
              external={false}
            />
            <ContactLink
              href="https://www.instagram.com/noyashlomo?utm_source=qr"
              icon={<InstagramIcon />}
              text="Instagram"
            />
            <ContactLink
              href="https://www.tiktok.com/@noyalachan?_r=1&_t=ZS-96pJauUzNoO"
              icon={<TikTokIcon />}
              text="TikTok"
            />
            <ContactLine icon={<MapPin />} text={t("contact.studios")} />
            <ContactLine icon={<MapPin />} text={t("contact.reformerPilatesStudio")} />
          </div>
        </div>
      </ScrollReveal>
      <ScrollReveal delay={100}>
        <div className="mt-5 rounded-t-md bg-blush px-4 py-3 text-center text-xs text-primary-foreground">
          <p>{t("footer")}</p>
          <nav className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
            <a className="underline-offset-4 hover:underline" href={termsPath}>
              {t("footerLinks.terms")}
            </a>
          </nav>
        </div>
        <div className="mt-3 flex min-h-6 justify-center text-[0.6875rem] leading-4">
          <a
            className="group inline-flex min-h-6 items-center gap-[.45em] whitespace-nowrap rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            href="https://class-kit-studio.topsyde.quest/"
            target="_blank"
            rel="noopener"
          >
            <svg
              className="size-[1.05em] flex-none transition-transform duration-500 group-hover:rotate-x-180 group-focus-visible:rotate-x-180 motion-reduce:transition-none motion-reduce:group-hover:transform-none motion-reduce:group-focus-visible:transform-none"
              viewBox="0 0 30 30"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                fillRule="evenodd"
                d="M0 0h30v30H0z M7 7.5h16v4h-6v11h-4v-11H7z"
              />
            </svg>
            <span>
              {t("creditPrefix")}{" "}
              <bdi dir="ltr" className="group-hover:underline group-hover:underline-offset-[.25em] group-focus-visible:underline group-focus-visible:underline-offset-[.25em]">
                Topsyde Studios
              </bdi>
            </span>
          </a>
        </div>
      </ScrollReveal>
    </footer>
  );
}
