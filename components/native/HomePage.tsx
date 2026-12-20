// The home page, ported from the approved first-screen comp
// (.shipsite/plan/approved-drafts/home.html): the tool first, then the
// page's sections in the copy's own order, each composed for its job, and
// the closing action back at the tool. Every word comes from the `content`
// prop (content/home.json) or lib/ui-strings.ts; the two design figures and
// their captions are the comp's own.
import { HeroTool, Section } from "@/components/Layout";
import BrowserUpscaler from "./upscale/BrowserUpscaler";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich, RichInline } from "./Rich";
import { DataTable } from "./DataTable";
import { uiStringsFor } from "@/lib/ui-strings";
import type { UiStrings } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageImage, PageSection, PageTable } from "@/lib/content";

function Figure({ image }: { image: PageImage }) {
  return (
    <figure className="ss-figure">
      <img src={image.src} alt={image.alt} loading="lazy" />
      {image.caption || (image.credit && image.sourceUrl) ? (
        <figcaption className="ss-figcaption">
          {image.caption ? <span>{image.caption} </span> : null}
          {image.credit && image.sourceUrl ? <a href={image.sourceUrl}>{image.credit}</a> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

function HowItWorks({ section }: { section: PageSection }) {
  return (
    <Section
      id={section.id}
      title={section.title}
      lead={section.body}
      aside={section.image ? <Figure image={section.image} /> : null}
    >
      <ol className="ss-steps">
        {(section.steps ?? []).map((step, index) => (
          <li key={step.title}>
            <span className="ss-step-title">
              <span className="ss-step-n" aria-hidden="true">{index + 1}</span>
              {" "}
              {step.title}
            </span>
            <span className="ss-step-body">
              <RichInline text={step.body} />
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function UseCases({ section }: { section: PageSection }) {
  return (
    <Section
      id={section.id}
      title={section.title}
      lead={section.body}
      aside={
        <Figure
          image={{
            src: "/images/old-photos.png",
            alt: "Vintage photo albums open on a display shelf",
            caption: "The kind of source this tool gets: a photograph that exists only as a small print.",
          }}
        />
      }
    >
      <div className="ss-set">
        <div className="ss-cards" data-columns="2">
          {(section.items ?? []).map((item) => (
            <article key={item.title} className="ss-card">
              <h3>{item.title}</h3>
              <p>
                <RichInline text={item.body} />
              </p>
            </article>
          ))}
        </div>
      </div>
    </Section>
  );
}

// Every cell states a fact the site's copy already states (the free tier on
// the pricing page, the tool's own labels): one table is the eye's landing
// place for the Questions section.
const glanceTable: PageTable = {
  columns: ["What", "The free browser tool"],
  rows: [
    { cells: ["Scale", "2x or 4x"] },
    { cells: ["Formats in", "JPG, PNG or WebP"] },
    { cells: ["Download", "Full-resolution PNG, no watermark"] },
    { cells: ["Where it runs", "In your browser — the file never leaves your device"] },
  ],
};

function Questions({
  section,
  faq,
  t,
}: {
  section: PageSection;
  faq: { question: string; answer: string }[];
  t: UiStrings;
}) {
  return (
    <Section
      id={section.id}
      title={section.title}
      lead={section.body}
      aside={
        <>
          <DataTable table={glanceTable} />
          <p className="ss-aside-note">
            <strong>{t.faqAsideTitle}</strong> {t.faqAsideBody}
          </p>
        </>
      }
    >
      <div className="ss-faq">
        {faq.map((entry, index) => (
          <details key={entry.question} open={index === 0}>
            <summary>{entry.question}</summary>
            <p>
              <RichInline text={entry.answer} />
            </p>
          </details>
        ))}
      </div>
    </Section>
  );
}

function Start({ section }: { section: PageSection }) {
  const cta = section.items?.[0] ?? null;
  return (
    <Section
      id={section.id}
      title={section.title}
      lead={section.body}
      band
      className="ss-closing"
      aside={
        <Figure
          image={{
            src: "/images/hero-workbench.png",
            alt: "Photographer reviewing photos on a computer",
            caption: "Where enlarged photos end up: on the screen, ready to use.",
          }}
        />
      }
    >
      <div className="ss-closing-action">
        {cta ? (
          <a className="ss-primary" href="#browser-upscale">
            {cta.title}
          </a>
        ) : null}
      </div>
      {cta?.body ? <p className="ss-closing-note">{cta.body}</p> : null}
    </Section>
  );
}

export default function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <HeroTool id="tool" title={content.h1} lead={t.homeLead}>
          <BrowserUpscaler strings={t} />
        </HeroTool>
        {content.sections.map((section) => {
          switch (section.id) {
            case "how-it-works":
              return <HowItWorks key={section.id} section={section} />;
            case "use-cases":
              return <UseCases key={section.id} section={section} />;
            case "faq":
              return <Questions key={section.id} section={section} faq={content.faq ?? []} t={t} />;
            case "start":
              return <Start key={section.id} section={section} />;
            case "before-after":
              // The prose keeps the reading column; its checklist note sits
              // beside it in Section's aside, so the right half is not empty.
              return (
                <Section
                  key={section.id}
                  id={section.id}
                  title={section.title}
                  aside={
                    section.items?.[0] ? (
                      <p className="ss-aside-note">
                        <strong>{section.items[0].title}</strong>{" "}
                        <RichInline text={section.items[0].body} />
                      </p>
                    ) : null
                  }
                >
                  <Rich text={section.body} />
                </Section>
              );
            case "what-upscaling-does":
              // The copy's lead ends with "What that means for your picture:"
              // — its five titled facts answer it as list rows, title beside
              // body, so the section scans fact by fact instead of running as
              // one long paragraph. Every word stays verbatim.
              return (
                <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                  <ol className="ss-fact-rows">
                    {(section.items ?? []).map((item) => (
                      <li key={item.title}>
                        <h3>{item.title}</h3>
                        <p>
                          <RichInline text={item.body} />
                        </p>
                      </li>
                    ))}
                  </ol>
                </Section>
              );
            default:
              return (
                <Section key={section.id} id={section.id} title={section.title}>
                  <Rich text={section.body} />
                  {section.items?.length ? (
                    <div className="ss-set">
                      <div className="ss-cards" data-columns="2">
                        {section.items.map((item) => (
                          <article key={item.title} className="ss-card">
                            <h3>{item.title}</h3>
                            <p>
                              <RichInline text={item.body} />
                            </p>
                          </article>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </Section>
              );
          }
        })}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
