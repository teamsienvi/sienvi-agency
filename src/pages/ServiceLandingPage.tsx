import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Quote,
  Sparkles,
  Video,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import NotFound from "@/pages/NotFound";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  SERVICE_LANDING_PAGE_MAP,
  ServiceLandingPageConfig,
} from "@/lib/serviceLandingPages";

const CALENDAR_BOOKING_URL = "https://calendar.app.google/EgRs3h4riwwpo4cs6";

export default function ServiceLandingPage() {
  const { slug } = useParams<{ slug: string }>();
  const config: ServiceLandingPageConfig | undefined = slug
    ? SERVICE_LANDING_PAGE_MAP[slug]
    : undefined;

  useEffect(() => {
    if (!config) return;

    const canonicalUrl = `https://sienvi.com${config.path}`;

    const serviceSchema = {
      "@context": "https://schema.org",
      "@type": "Service",
      name: `${config.h1} ${config.h1Highlight}`,
      serviceType: config.navLabel,
      description: config.description,
      url: canonicalUrl,
      provider: {
        "@type": "Organization",
        name: "Sienvi",
        url: "https://sienvi.com",
        email: "info@sienvi.com",
      },
      areaServed: {
        "@type": "Country",
        name: "United States",
      },
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: config.deliverablesHeading,
        itemListElement: config.deliverables.map((d) => ({
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: d.title,
            description: d.description,
          },
        })),
      },
    };

    const faqSchema = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: config.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    };

    const breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: "https://sienvi.com/",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Services",
          item: "https://sienvi.com/select-services",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: config.navLabel,
          item: canonicalUrl,
        },
      ],
    };

    const upsertJsonLd = (id: string, data: object) => {
      let script = document.getElementById(id);
      if (!script) {
        script = document.createElement("script");
        script.id = id;
        script.setAttribute("type", "application/ld+json");
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(data);
    };

    upsertJsonLd("service-page-jsonld", serviceSchema);
    upsertJsonLd("service-faq-jsonld", faqSchema);
    upsertJsonLd("service-breadcrumb-jsonld", breadcrumbSchema);

    return () => {
      document.getElementById("service-page-jsonld")?.remove();
      document.getElementById("service-faq-jsonld")?.remove();
      document.getElementById("service-breadcrumb-jsonld")?.remove();
    };
  }, [config]);

  if (!config) {
    return <NotFound />;
  }

  const relatedPages = config.relatedSlugs
    .map((s) => SERVICE_LANDING_PAGE_MAP[s])
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-primary selection:text-primary-foreground">
      <SEOHead
        title={config.title}
        description={config.description}
        canonical={`https://sienvi.com${config.path}`}
      />
      <Navbar />

      <main className="flex-grow pt-24 pb-20">
        {/* Breadcrumb */}
        <div className="container-custom max-w-6xl mx-auto px-4 pt-6 pb-2">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link to="/select-services" className="hover:text-foreground transition-colors">
              Services
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-foreground font-medium">{config.navLabel}</span>
          </nav>
        </div>

        {/* Hero Section */}
        <section className="relative overflow-hidden py-12 lg:py-20 border-b border-border/40">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />
          <div className="container-custom relative z-10 max-w-5xl mx-auto px-4 text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold mb-6 uppercase tracking-wider"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{config.eyebrow}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight mb-6"
            >
              {config.h1}{" "}
              <span className="bg-sienvi-gradient bg-clip-text text-transparent">
                {config.h1Highlight}
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.14 }}
              className="text-base sm:text-lg text-muted-foreground max-w-3xl mx-auto mb-10 leading-relaxed"
            >
              {config.subheadline}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-3.5"
            >
              <Button
                size="lg"
                className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-8 shadow-lg shadow-primary/20"
                onClick={() => {
                  window.location.href = CALENDAR_BOOKING_URL;
                }}
              >
                <Calendar className="w-4 h-4 mr-2" />
                Book Your Strategy Call
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto px-7">
                <Link to="/select-services">
                  Explore Custom Packages
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </motion.div>
          </div>
        </section>

        {/* Deliverables Grid */}
        <section className="py-16 lg:py-20">
          <div className="container-custom max-w-6xl mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center mb-12">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">
                {config.deliverablesHeading}
              </h2>
              <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                {config.deliverablesSubheading}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {config.deliverables.map((item) => (
                <Card
                  key={item.title}
                  className="border-border/80 bg-card/90 shadow-xs hover:border-primary/40 transition-colors"
                >
                  <CardContent className="p-6 space-y-3">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-bold text-foreground">{item.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Delivery Process */}
        <section className="py-16 bg-muted/25 border-y border-border/50">
          <div className="container-custom max-w-6xl mx-auto px-4">
            <div className="max-w-2xl mx-auto text-center mb-12">
              <h2 className="text-3xl font-bold tracking-tight mb-2">How Sienvi Delivers</h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                A transparent, execution-first sprint process from audit to live production.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {config.process.map((step) => (
                <div
                  key={step.step}
                  className="p-6 rounded-xl bg-card border border-border/80 shadow-xs space-y-2.5"
                >
                  <span className="text-xs font-mono font-bold text-primary tracking-wider">
                    STEP {step.step}
                  </span>
                  <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Client Proof */}
        <section className="py-16">
          <div className="container-custom max-w-4xl mx-auto px-4">
            <Card className="border-primary/25 bg-gradient-to-br from-primary/5 via-card to-card shadow-sm">
              <CardContent className="p-8 sm:p-10 text-center space-y-5">
                <Quote className="w-8 h-8 text-primary mx-auto opacity-80" />
                <blockquote className="text-base sm:text-lg text-foreground leading-relaxed italic">
                  “{config.proof.quote}”
                </blockquote>
                <div>
                  <p className="font-bold text-sm text-foreground">{config.proof.author}</p>
                  <p className="text-xs text-muted-foreground">{config.proof.role}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* FAQ Section (AEO / People Also Ask Optimized) */}
        <section className="py-14 bg-muted/20 border-t border-border/50">
          <div className="container-custom max-w-4xl mx-auto px-4">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary uppercase tracking-wider mb-2">
                <HelpCircle className="w-3.5 h-3.5" />
                Frequently Asked Questions
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Common Questions About {config.navLabel}
              </h2>
            </div>

            <Accordion type="single" collapsible className="w-full space-y-3">
              {config.faqs.map((faq, idx) => (
                <AccordionItem
                  key={faq.question}
                  value={`faq-${idx}`}
                  className="border border-border/80 rounded-xl px-5 bg-card"
                >
                  <AccordionTrigger className="text-left text-sm sm:text-base font-semibold hover:no-underline py-4">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-4">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* Related Services Internal Linking */}
        <section className="py-14">
          <div className="container-custom max-w-6xl mx-auto px-4">
            <h2 className="text-xl sm:text-2xl font-bold mb-6 text-center">
              Related Sienvi Agency Services
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {relatedPages.map((rel) => (
                <Link
                  key={rel.slug}
                  to={rel.path}
                  className="group p-5 rounded-xl border border-border/80 bg-card hover:border-primary/50 transition-all flex flex-col justify-between gap-3"
                >
                  <div>
                    <h3 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                      {rel.navLabel}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1.5 line-clamp-3">
                      {rel.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    Explore Service <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}

              <Link
                to="/ugc-ai-influencer"
                className="group p-5 rounded-xl border border-border/80 bg-card hover:border-primary/50 transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-primary mb-1">
                    <Video className="w-3.5 h-3.5" />
                    <span className="text-[11px] font-semibold uppercase tracking-wide">AI Lab</span>
                  </div>
                  <h3 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                    AI UGC Video &amp; Influencer Lab
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1.5 line-clamp-3">
                    Autonomous AI creator fleets and founder digital twins for high-converting paid social video ads.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  Explore AI Lab <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="py-12">
          <div className="container-custom max-w-4xl mx-auto px-4">
            <div className="p-8 sm:p-10 rounded-2xl border border-primary/30 bg-card text-center space-y-4 shadow-lg">
              <h2 className="text-2xl sm:text-3xl font-bold">
                Ready to Scale With {config.navLabel}?
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
                Schedule a strategy call with the Sienvi team to scope your custom roadmap, timeline, and ROI targets.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Button
                  size="lg"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-8"
                  onClick={() => {
                    window.location.href = CALENDAR_BOOKING_URL;
                  }}
                >
                  Book Strategy Call
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="mailto:info@sienvi.com">Email info@sienvi.com</a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
