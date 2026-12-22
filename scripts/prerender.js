import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

const ORG_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Sienvi',
  alternateName: 'Sienvi Agency',
  url: 'https://sienvi.com',
  logo: 'https://sienvi.com/assets/sienvi_logo_text.png',
  sameAs: [
    'https://www.instagram.com/sienviagency/',
    'https://www.facebook.com/profile.php?id=61581875227035',
    'https://www.linkedin.com/in/sienvi-agency-8961b2385/',
    'https://www.tiktok.com/@sienviagency_',
  ],
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'info@sienvi.com',
    contactType: 'customer support',
  },
};

function buildServiceJsonLd({ name, serviceType, description, canonical, deliverables, faqs, navLabel }) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name,
      serviceType,
      description,
      url: canonical,
      provider: {
        '@type': 'Organization',
        name: 'Sienvi',
        url: 'https://sienvi.com',
        email: 'info@sienvi.com',
      },
      areaServed: { '@type': 'Country', name: 'United States' },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name,
        itemListElement: deliverables.map((d) => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name: d.title, description: d.description },
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://sienvi.com/' },
        { '@type': 'ListItem', position: 2, name: 'Services', item: 'https://sienvi.com/select-services' },
        { '@type': 'ListItem', position: 3, name: navLabel, item: canonical },
      ],
    },
  ];
}

function buildServiceHtml({ subheadline, deliverablesHeading, deliverables, faqs }) {
  const deliverablesHtml = deliverables
    .map((d) => `<div><h3>${d.title}</h3><p>${d.description}</p></div>`)
    .join('\n');
  const faqsHtml = faqs
    .map((f) => `<div><h3>${f.question}</h3><p>${f.answer}</p></div>`)
    .join('\n');

  return `
    <section>
      <p>${subheadline}</p>
      <a href="https://calendar.app.google/EgRs3h4riwwpo4cs6">Book Your Strategy Call</a>
      <a href="/select-services">Explore Custom Packages</a>
    </section>
    <section>
      <h2>${deliverablesHeading}</h2>
      ${deliverablesHtml}
    </section>
    <section>
      <h2>Frequently Asked Questions</h2>
      ${faqsHtml}
    </section>
  `;
}

const aiAutomationSpec = {
  navLabel: 'AI Automation Agency',
  name: 'AI Automation Agency & Custom AI Workflow Systems',
  serviceType: 'AI Automation Agency',
  description:
    'Partner with an AI automation agency building custom AI agents, multi-agent systems, and AI workflow automation services for e-commerce and growing businesses.',
  canonical: 'https://sienvi.com/services/ai-automation-agency',
  subheadline:
    'Eliminate manual bottlenecks with production-ready AI agents, multi-agent workflows, CRM and ERP integrations, and hands-on AI automation consulting built for e-commerce and service businesses.',
  deliverablesHeading: 'AI Automation Services Built for Measurable ROI',
  deliverables: [
    {
      title: 'Custom AI Agent Development',
      description:
        'Design and deploy autonomous AI agents that research leads, triage support tickets, reconcile billing, update databases, and execute repeatable SOPs across your stack.',
    },
    {
      title: 'AI Workflow Automation Services',
      description:
        'Connect Shopify, Stripe, HubSpot, Slack, Google Workspace, and internal databases with deterministic guardrails so data flows automatically without manual copy-pasting.',
    },
    {
      title: 'Multi-Agent AI Systems',
      description:
        'Orchestrate specialized agents for research, content creation, QA review, and executive reporting with logging, cost controls, and clear approval checkpoints.',
    },
    {
      title: 'AI Automation for E-Commerce',
      description:
        'Automate product catalog enrichment, order lifecycle notifications, retention workflows, ad reporting dashboards, and customer support routing.',
    },
    {
      title: 'AI Automation Consulting & Roadmapping',
      description:
        'Work directly with senior AI automation consultants to audit manual operations, prioritize high-leverage use cases, and avoid brittle no-code prototypes.',
    },
    {
      title: 'Custom Data Dashboards & Operations Portals',
      description:
        'Replace scattered spreadsheets with unified KPI dashboards, project trackers, and real-time operational telemetry tailored to your leadership team.',
    },
  ],
  faqs: [
    {
      question: 'What do AI automation agencies do?',
      answer:
        'An AI automation agency audits repetitive operational, marketing, and customer-facing processes and builds custom AI agents, LLM-powered assistants, and API workflow integrations that execute those tasks automatically with human oversight.',
    },
    {
      question: 'What workflows can an AI automation agency automate for e-commerce and small businesses?',
      answer:
        'Common high-ROI automations include 24/7 Shopify AI customer support chatbots, automated ad and SEO reporting dashboards, CRM lead enrichment and follow-up, inventory and order notifications, content production pipelines, and internal SOP execution.',
    },
    {
      question: 'How much do AI automation agency services cost?',
      answer:
        'Pricing is custom-scoped based on system complexity, integrations, and ongoing support needs—ranging from focused single-workflow builds to full monthly AI automation and growth retainers.',
    },
    {
      question: 'How fast can Sienvi deploy a working AI agent or workflow?',
      answer:
        'Most clients move from scoping call to a live working prototype within 2 to 4 weeks, followed by iterative hardening, team onboarding, and ongoing optimization.',
    },
  ],
};

const aeoSpec = {
  navLabel: 'AEO & AI Search Optimization',
  name: 'AEO Agency & AI Search Optimization Services',
  serviceType: 'Answer Engine Optimization & SEO',
  description:
    'Rank in Google Search, ChatGPT, Perplexity, and Google AI Overviews with our AEO agency, generative engine optimization (GEO), and technical AI SEO services.',
  canonical: 'https://sienvi.com/services/aeo-ai-search-optimization',
  subheadline:
    'Capture high-intent buyers across traditional Google search and AI answer engines—including ChatGPT, Perplexity, Gemini, and Google AI Overviews—with structured entity SEO, authoritative content, and technical schema.',
  deliverablesHeading: 'Answer Engine Optimization (AEO) & Technical SEO Stack',
  deliverables: [
    {
      title: 'Answer Engine Optimization (AEO) Architecture',
      description:
        'Structure service pages, FAQs, comparison tables, and direct-answer blocks so ChatGPT, Perplexity, Claude, and Google AI Overviews extract and cite your brand accurately.',
    },
    {
      title: 'Generative Engine Optimization (GEO) Content',
      description:
        'Publish evidence-backed guides, buyer-intent service pages, and People Also Ask answers engineered around real search prompts uncovered via Ubersuggest and AnswerThePublic.',
    },
    {
      title: 'Technical SEO, Prerendering & Crawler Access',
      description:
        'Ensure fast Core Web Vitals, clean canonicals, XML sitemaps, static prerendering, and explicit crawler accessibility for Googlebot, Bingbot, GPTBot, and PerplexityBot.',
    },
    {
      title: 'Structured JSON-LD Schema Markup',
      description:
        'Implement validated Organization, Service, Product, FAQPage, and BreadcrumbList schema to disambiguate your brand entities for search and AI knowledge graphs.',
    },
    {
      title: 'Weekly Rank Tracking & Keyword Expansion',
      description:
        'Track non-branded commercial keywords every week, prune non-performing targets, and continuously expand into winnable low-difficulty service queries.',
    },
    {
      title: 'Authority & Quality Backlink Strategy',
      description:
        'Build relevant domain authority through digital PR, partner citations, and niche placements that strengthen both Google rankings and LLM brand trust.',
    },
  ],
  faqs: [
    {
      question: 'What is Answer Engine Optimization (AEO)?',
      answer:
        'Answer Engine Optimization (AEO) is the practice of structuring your website content, entities, FAQs, and JSON-LD schema so AI search tools—such as ChatGPT, Perplexity, Gemini, and Google AI Overviews—select and cite your business as the authoritative answer.',
    },
    {
      question: 'How is AEO / GEO different from traditional SEO?',
      answer:
        'Traditional SEO focuses on ranking web pages in Google blue-link results, while AEO and Generative Engine Optimization (GEO) ensure your brand is retrieved and cited directly inside AI-generated answers.',
    },
    {
      question: 'How long do AI search optimization and AEO services take to show results?',
      answer:
        'Technical fixes, prerendering, and schema improvements are indexed within days to weeks, while non-branded keyword rankings and AI citations build measurable momentum over 60 to 120 days.',
    },
    {
      question: 'Does Sienvi handle both e-commerce and B2B AEO/SEO?',
      answer:
        'Yes. We optimize Shopify stores, B2B portals, SaaS sites, and service businesses with tailored non-branded keyword architectures, technical SEO, and AEO-ready content.',
    },
  ],
};

const chatbotSpec = {
  navLabel: 'AI Chatbots for E-Commerce',
  name: 'AI Chatbot Agency & AI Chatbots for E-Commerce',
  serviceType: 'AI Chatbot Development',
  description:
    'Deploy a branded AI chatbot for Shopify and e-commerce stores. Our AI chatbot agency builds 24/7 AI assistants trained on your catalog, FAQs, and order policies.',
  canonical: 'https://sienvi.com/services/ai-chatbot-ecommerce',
  subheadline:
    'Turn store visitors into buyers around the clock with a custom AI chatbot trained on your exact products, brand voice, shipping policies, and customer support knowledge base.',
  deliverablesHeading: 'Branded AI Assistants Engineered to Convert & Support',
  deliverables: [
    {
      title: 'Shopify & E-Commerce AI Shopping Assistant',
      description:
        'Recommend the right products, answer sizing or compatibility questions, handle pre-purchase objections, and guide shoppers directly to checkout.',
    },
    {
      title: 'Brand-Voice Calibrated Persona',
      description:
        'Train your AI assistant to sound unmistakably like your brand with strict accuracy rules and zero hallucinations.',
    },
    {
      title: 'Knowledge Base & Policy Ingestion',
      description:
        'Sync product catalogs, FAQs, shipping rules, warranty terms, and help docs so answers stay accurate as inventory and policies change.',
    },
    {
      title: 'Automated Support Deflection & Escalation',
      description:
        'Resolve routine order status, returns, and product-care inquiries instantly while escalating complex cases to your human support team.',
    },
    {
      title: 'Lead Capture & CRM Sync',
      description:
        'Qualify B2B and wholesale leads in chat, book strategy calls, and push conversation summaries directly into your CRM.',
    },
    {
      title: 'Safety, Privacy & Ongoing QA Testing',
      description:
        'Every assistant ships with prompt-injection safeguards, compliance guardrails, live conversation auditing, and continuous accuracy tuning.',
    },
  ],
  faqs: [
    {
      question: 'How does an AI chatbot for e-commerce increase sales?',
      answer:
        'An e-commerce AI chatbot answers pre-purchase questions in seconds, recommends matching products based on customer needs, explains shipping and return policies clearly, and removes friction right before checkout—24/7.',
    },
    {
      question: 'Can Sienvi integrate a custom AI chatbot with Shopify?',
      answer:
        'Yes. We build and embed custom AI assistants directly on Shopify storefronts, syncing your product catalog, FAQs, store policies, and support handoff workflows.',
    },
    {
      question: 'How do you prevent an AI chatbot from giving wrong answers?',
      answer:
        'We ground responses strictly in your approved knowledge base and policies, enforce refusal and escalation rules for unknown questions, and run thorough customer-side QA testing before launch.',
    },
    {
      question: 'Can the AI chatbot match our brand tone of voice?',
      answer:
        'Absolutely. Every assistant is calibrated to your brand guidelines and voice—from playful D2C brands to professional B2B companies.',
    },
  ],
};

const amazonPaidAdsSpec = {
  navLabel: 'Amazon PPC & Paid Ads',
  name: 'Amazon Ads Agency, Amazon PPC Management & Paid Social Agency',
  serviceType: 'Amazon PPC & Paid Social Advertising',
  description:
    'Scale profitable acquisition with our Amazon ads agency, Amazon PPC management services, Meta & TikTok paid social campaigns, and social media automation.',
  canonical: 'https://sienvi.com/services/amazon-ppc-paid-ads-agency',
  subheadline:
    'Drive measurable ROAS and lower ACoS across Amazon PPC, Meta Ads, TikTok Ads, Google Ads, and automated social media channels—backed by real-time analytics and high-converting creative.',
  deliverablesHeading: 'Omnichannel Paid Media & Amazon Growth Services',
  deliverables: [
    {
      title: 'Amazon PPC Management Services',
      description:
        'Full-funnel Sponsored Products, Sponsored Brands, and Sponsored Display campaign architecture, search-term harvesting, negative keyword sculpting, and ACoS/TACoS optimization.',
    },
    {
      title: 'Amazon A+ Content & Listing Conversion',
      description:
        'High-converting Amazon A+ Content design, Brand Story modules, storefront optimization, and infographic guidance engineered to maximize listing conversion rate.',
    },
    {
      title: 'Meta Ads Agency (Facebook & Instagram)',
      description:
        'Structured prospecting, retargeting, Advantage+ shopping campaigns, and rapid creative testing built for e-commerce and lead generation brands.',
    },
    {
      title: 'TikTok, YouTube & Google Ads Management',
      description:
        'Capture high-intent search demand on Google Shopping & Search while scaling thumb-stopping short-form video ads on TikTok and YouTube.',
    },
    {
      title: 'Social Media Management & Automation',
      description:
        'Consistent multi-platform content creation, AI-assisted copy and visual production, cross-channel scheduling, and active community management.',
    },
    {
      title: 'Transparent Analytics & Weekly Optimization',
      description:
        'Monitor spend, ROAS, ACoS, and conversion trends clearly with weekly executive updates and continuous bid and creative iteration.',
    },
  ],
  faqs: [
    {
      question: 'What is included in your Amazon PPC management services?',
      answer:
        'Our Amazon PPC management covers campaign structure and setup, keyword research and search-term harvesting, negative keyword pruning, daily bid optimization, Sponsored Products/Brands/Display management, and TACoS-focused performance reporting.',
    },
    {
      question: 'Can we combine Amazon Ads with Meta Ads, TikTok Ads, or Google Ads?',
      answer:
        'Yes. Our per-channel Advertising Package lets you start with a single channel or bundle 3+ channels (Amazon, Google, Meta, TikTok, YouTube, LinkedIn, Reddit) with bundle savings and unified reporting.',
    },
    {
      question: 'Do you also create the ad creatives and UGC videos?',
      answer:
        'Yes. You can pair our paid media management with our Social Media Suite and UGC AI Influencer & Video Lab for rapid multi-hook ad creative testing without studio delays.',
    },
    {
      question: 'How do you measure paid advertising success?',
      answer:
        'We focus on profitable business metrics—ROAS, MER, ACoS/TACoS, qualified lead cost, and net contribution margin—rather than vanity impressions.',
    },
  ],
};

const webShopifyLmsSpec = {
  navLabel: 'Web, Shopify & LMS Development',
  name: 'Shopify, Custom Web & Custom LMS Development Agency',
  serviceType: 'Web, Shopify & LMS Development',
  description:
    'Build high-converting storefronts and platforms with our Shopify development agency, custom web development team, and custom LMS development services.',
  canonical: 'https://sienvi.com/services/custom-web-shopify-lms-development',
  subheadline:
    'Launch fast, conversion-engineered websites, Shopify e-commerce stores, B2B wholesale portals, and custom learning management systems (LMS) with technical SEO and AI tools built in from day one.',
  deliverablesHeading: 'Full-Stack Web, E-Commerce & LMS Engineering',
  deliverables: [
    {
      title: 'Shopify Development & Store Optimization',
      description:
        'Custom Shopify storefronts, theme optimization, conversion-focused product pages, B2B wholesale portals, and native AI shopping assistant integrations.',
    },
    {
      title: 'Custom Website Development Agency',
      description:
        'Modern React, Next.js, and responsive web builds engineered for lightning load speeds, clean accessibility, SEO/AEO structure, and clear lead capture.',
    },
    {
      title: 'Custom LMS Development Services',
      description:
        'Branded learning management systems for course creators, coaches, and enterprise training—featuring course builders, quizzes, progress tracking, and member portals.',
    },
    {
      title: 'Client Portals & Web Applications',
      description:
        'Secure authentication, role-based dashboards, digital contract signing, Stripe subscription billing, and automated client onboarding portals.',
    },
    {
      title: 'SEO Foundation & Analytics Instrumentation',
      description:
        'Clean semantic HTML, metadata, structured JSON-LD schema, XML sitemaps, GA4 conversion tracking, and ad pixels configured properly at launch.',
    },
    {
      title: 'Training, Handoff & Ongoing Support',
      description:
        'Full documentation, team walkthroughs, and optional monthly maintenance so your site stays fast, secure, and up to date.',
    },
  ],
  faqs: [
    {
      question: 'What does a Shopify development agency build?',
      answer:
        'We design and engineer custom Shopify storefronts, high-converting product pages, B2B wholesale portals, custom apps and integrations, technical SEO improvements, and embedded AI shopping assistants.',
    },
    {
      question: 'Why choose custom LMS development over an off-the-shelf platform?',
      answer:
        'Custom LMS development gives you 100% brand ownership, zero per-seat SaaS lock-in, tailored student progress workflows, custom assessments, and direct integration with your CRM, Stripe billing, and AI tutors.',
    },
    {
      question: 'Are SEO and mobile responsiveness included in your custom web development?',
      answer:
        'Yes. Every website we build ships with responsive mobile design, clean semantic headings, meta tags, structured JSON-LD schema, fast asset delivery, and analytics tracking.',
    },
    {
      question: 'Can Sienvi redesign or optimize our existing website instead of starting from scratch?',
      answer:
        'Yes. We regularly audit and upgrade existing Shopify, WordPress, and custom React/web applications to fix performance issues, improve conversions, and add AI automation features.',
    },
  ],
};

const routes = [
  {
    path: '',
    title: 'AI Automation Agency, AEO/SEO & Growth Services | Sienvi',
    description:
      'AI automation agency building custom AI agents, Shopify AI chatbots, AEO & AI search optimization, AI UGC video fleets, Amazon PPC, paid social ads, and custom LMS/web platforms.',
    canonical: 'https://sienvi.com/',
    h1: 'AI Automation Agency & Full-Funnel Growth Systems — Sienvi',
    jsonLd: [
      ORG_JSONLD,
      {
        '@context': 'https://schema.org',
        '@type': 'ProfessionalService',
        name: 'Sienvi Agency',
        description:
          'AI automation agency delivering custom AI agents, AEO & AI search optimization, e-commerce AI chatbots, AI UGC video fleets, Amazon PPC, paid social ads, and custom Shopify & LMS development.',
        image: 'https://sienvi.com/assets/sienvi_logo_text.png',
        email: 'info@sienvi.com',
        url: 'https://sienvi.com',
        priceRange: '$$$',
        areaServed: 'United States',
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Sienvi Agency Services',
          itemListElement: [
            { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'AI Automation Agency & Custom AI Agents', url: 'https://sienvi.com/services/ai-automation-agency' } },
            { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'AEO & AI Search Optimization Services', url: 'https://sienvi.com/services/aeo-ai-search-optimization' } },
            { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'AI Chatbot Agency for E-Commerce', url: 'https://sienvi.com/services/ai-chatbot-ecommerce' } },
            { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'AI Influencer Marketing & AI UGC Video Lab', url: 'https://sienvi.com/ugc-ai-influencer' } },
            { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Amazon PPC Management & Paid Social Ads', url: 'https://sienvi.com/services/amazon-ppc-paid-ads-agency' } },
            { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Shopify, Custom Web & Custom LMS Development', url: 'https://sienvi.com/services/custom-web-shopify-lms-development' } },
          ],
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'What do AI automation agencies do?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'An AI automation agency audits manual business, marketing, and e-commerce workflows and builds custom AI agents, Shopify AI chatbots, multi-agent systems, and API integrations that execute repeatable operations automatically.',
            },
          },
          {
            '@type': 'Question',
            name: 'What is Answer Engine Optimization (AEO) and how does Sienvi help businesses rank in AI search?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Answer Engine Optimization (AEO) and Generative Engine Optimization (GEO) structure your service pages, direct-answer FAQs, technical SEO, and JSON-LD schema so Google Search, Google AI Overviews, ChatGPT, and Perplexity cite your business for high-intent queries.',
            },
          },
          {
            '@type': 'Question',
            name: 'How do I get started with Sienvi?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'All services are custom-tailored to the client. Schedule a strategy call via our online calendar booking link or email us directly at info@sienvi.com.',
            },
          },
        ],
      },
    ],
    content: `
      <section>
        <p>Sienvi is an AI automation agency helping e-commerce brands, course creators, and growing businesses scale with custom AI agents, Shopify AI chatbots, Answer Engine Optimization (AEO), AI UGC video fleets, Amazon PPC management, paid social ads, and custom web and LMS development.</p>
        <a href="https://calendar.app.google/EgRs3h4riwwpo4cs6">Book Your Strategy Call</a>
      </section>
      <section>
        <h2>Core AI Automation &amp; Growth Agency Services</h2>
        <div>
          <h3><a href="/services/ai-automation-agency">AI Automation Agency &amp; Custom AI Agents</a></h3>
          <p>Custom AI agent development, multi-agent AI systems, and AI workflow automation services for e-commerce and growing businesses.</p>
        </div>
        <div>
          <h3><a href="/services/aeo-ai-search-optimization">AEO Agency &amp; AI Search Optimization (GEO &amp; SEO)</a></h3>
          <p>Answer Engine Optimization services, Generative Engine Optimization, technical SEO, and AI visibility across Google, ChatGPT, and Perplexity.</p>
        </div>
        <div>
          <h3><a href="/services/ai-chatbot-ecommerce">AI Chatbot Agency for Shopify &amp; E-Commerce</a></h3>
          <p>Branded 24/7 e-commerce AI chatbots trained on your product catalog, FAQs, and store policies to lift conversions and automate customer support.</p>
        </div>
        <div>
          <h3><a href="/ugc-ai-influencer">AI Influencer Marketing &amp; AI UGC Video Agency</a></h3>
          <p>Autonomous AI creator fleets, founder digital twin avatars, and high-converting AI UGC video ads with 24–48h turnaround.</p>
        </div>
        <div>
          <h3><a href="/services/amazon-ppc-paid-ads-agency">Amazon Ads Agency, PPC Management &amp; Paid Social</a></h3>
          <p>Amazon PPC management services, Amazon A+ content design, Meta Ads, TikTok Ads, Google Ads, and automated social media management.</p>
        </div>
        <div>
          <h3><a href="/services/custom-web-shopify-lms-development">Shopify, Custom Web &amp; Custom LMS Development</a></h3>
          <p>High-converting Shopify storefronts, custom websites, B2B wholesale portals, and custom LMS development services.</p>
        </div>
      </section>
      <section>
        <h2>Frequently Asked Questions</h2>
        <div>
          <h3>What do AI automation agencies do?</h3>
          <p>An AI automation agency audits manual business, marketing, and e-commerce workflows and builds custom AI agents, Shopify AI chatbots, multi-agent systems, and API integrations that execute repeatable operations automatically.</p>
        </div>
        <div>
          <h3>What is Answer Engine Optimization (AEO)?</h3>
          <p>Answer Engine Optimization (AEO) and Generative Engine Optimization (GEO) structure your service pages, direct-answer FAQs, technical SEO, and JSON-LD schema so Google Search, Google AI Overviews, ChatGPT, and Perplexity cite your business.</p>
        </div>
      </section>
    `,
  },
  {
    path: 'services/ai-automation-agency',
    title: 'AI Automation Agency & Custom AI Agents for Business | Sienvi',
    description: aiAutomationSpec.description,
    canonical: aiAutomationSpec.canonical,
    h1: 'AI Automation Agency & Custom AI Workflow Systems',
    jsonLd: buildServiceJsonLd(aiAutomationSpec),
    content: buildServiceHtml(aiAutomationSpec),
  },
  {
    path: 'services/aeo-ai-search-optimization',
    title: 'AEO Agency & AI Search Optimization Services (GEO & SEO) | Sienvi',
    description: aeoSpec.description,
    canonical: aeoSpec.canonical,
    h1: 'AEO Agency & AI Search Optimization Services',
    jsonLd: buildServiceJsonLd(aeoSpec),
    content: buildServiceHtml(aeoSpec),
  },
  {
    path: 'services/ai-chatbot-ecommerce',
    title: 'AI Chatbot Agency & Custom AI Chatbot for E-Commerce | Sienvi',
    description: chatbotSpec.description,
    canonical: chatbotSpec.canonical,
    h1: 'AI Chatbot Agency & AI Chatbots for E-Commerce',
    jsonLd: buildServiceJsonLd(chatbotSpec),
    content: buildServiceHtml(chatbotSpec),
  },
  {
    path: 'services/amazon-ppc-paid-ads-agency',
    title: 'Amazon Ads Agency, Amazon PPC Management & Paid Social | Sienvi',
    description: amazonPaidAdsSpec.description,
    canonical: amazonPaidAdsSpec.canonical,
    h1: 'Amazon Ads, PPC Management & Paid Social Agency',
    jsonLd: buildServiceJsonLd(amazonPaidAdsSpec),
    content: buildServiceHtml(amazonPaidAdsSpec),
  },
  {
    path: 'services/custom-web-shopify-lms-development',
    title: 'Shopify, Custom Web & Custom LMS Development Agency | Sienvi',
    description: webShopifyLmsSpec.description,
    canonical: webShopifyLmsSpec.canonical,
    h1: 'Shopify, Custom Web & Custom LMS Development Agency',
    jsonLd: buildServiceJsonLd(webShopifyLmsSpec),
    content: buildServiceHtml(webShopifyLmsSpec),
  },
  {
    path: 'ugc-ai-influencer',
    title: 'AI Influencer Marketing & AI UGC Video Agency | Sienvi',
    description:
      'Scale high-converting AI UGC video ads, AI influencer marketing fleets, and founder digital twins with 24–48h turnaround for Meta, TikTok, and e-commerce.',
    canonical: 'https://sienvi.com/ugc-ai-influencer',
    h1: 'AI Influencer Marketing & Autonomous AI UGC Video Fleets',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: 'AI Influencer Marketing & AI UGC Video Lab',
        serviceType: 'AI UGC Video & AI Influencer Agency',
        description:
          'Autonomous AI creator fleets, founder digital twins, and multi-hook AI UGC video ads with 24–48h turnaround.',
        url: 'https://sienvi.com/ugc-ai-influencer',
        provider: { '@type': 'Organization', name: 'Sienvi', url: 'https://sienvi.com' },
      },
    ],
    content: `
      <section>
        <p>Scale founder authority, relatable customer social proof, and multi-hook AI UGC video ads with our AI influencer agency—without camera burnout, creator flakiness, or weeks of production delay.</p>
        <a href="mailto:info@sienvi.com?subject=Inquiry%20about%20UGC%20AI%20Influencer%20Lab">Schedule Scoping Call</a>
      </section>
      <section>
        <h2>AI Influencer Marketing &amp; UGC Video Delivery Models</h2>
        <div>
          <h3>Foundry UGC: Founder Digital Twin</h3>
          <p>Digitize founders into high-authority AI avatars for thought-leadership reels and organic authority.</p>
        </div>
        <div>
          <h3>Multi-Persona AI Influencer Fleets</h3>
          <p>Relatable AI creator avatars tailored across diverse demographics for authentic social proof.</p>
        </div>
        <div>
          <h3>High-Volume AI UGC Video Ad Creatives</h3>
          <p>Rapid-fire PAS, '3 Reasons Why', and unboxing video ad hooks engineered for Meta, TikTok, and YouTube paid social campaigns.</p>
        </div>
      </section>
    `,
  },
  {
    path: 'select-services',
    title: 'Custom AI Automation, SEO/AEO & Paid Ads Packages | Sienvi',
    description:
      'Build a custom agency package with Sienvi: AI automation, custom AI agents, AEO & SEO, Shopify & LMS development, Amazon PPC, and multi-channel paid ads.',
    canonical: 'https://sienvi.com/select-services',
    h1: 'Custom AI Automation, AEO & Paid Advertising Packages',
    jsonLd: [ORG_JSONLD],
    content: `
      <section>
        <p>Customize your service scope with Sienvi's suite of AI automation, AEO/SEO, web &amp; LMS development, and omnichannel paid advertising packages.</p>
      </section>
      <section>
        <h2>Explore Specialized Service Pages</h2>
        <ul>
          <li><a href="/services/ai-automation-agency">AI Automation Agency &amp; Custom AI Agents</a></li>
          <li><a href="/services/aeo-ai-search-optimization">AEO Agency &amp; AI Search Optimization</a></li>
          <li><a href="/services/ai-chatbot-ecommerce">AI Chatbot Agency for Shopify &amp; E-Commerce</a></li>
          <li><a href="/ugc-ai-influencer">AI Influencer Marketing &amp; AI UGC Video Lab</a></li>
          <li><a href="/services/amazon-ppc-paid-ads-agency">Amazon PPC Management &amp; Paid Social Agency</a></li>
          <li><a href="/services/custom-web-shopify-lms-development">Shopify, Custom Web &amp; Custom LMS Development</a></li>
        </ul>
      </section>
    `,
  },
  {
    path: 'referral',
    title: 'Client Referral Program & Monthly Invoice Credits | Sienvi Agency',
    description:
      'Earn $250/month in recurring invoice credits for every business owner you refer to Sienvi. Unlimited referrals, zero cap on monthly savings.',
    canonical: 'https://sienvi.com/referral',
    h1: 'Sienvi Referral Program: Help Someone Win, Win With Them',
    jsonLd: [ORG_JSONLD],
    content: `
      <section>
        <p>Refer a business owner needing AI automation, AEO/SEO, Amazon PPC, or custom web development and receive $250/month in recurring invoice credits.</p>
        <a href="mailto:sienvifba@gmail.com?subject=Referral%20Submission">Submit a Referral</a>
      </section>
    `,
  },
  {
    path: 'login',
    title: 'Sign In | Sienvi Client & Member Portal',
    description:
      'Access your secure Sienvi client portal to view campaign analytics, track project progress, complete service onboarding, and access agency resources.',
    canonical: 'https://sienvi.com/login',
    h1: 'Client Portal & Member Sign In',
    jsonLd: [],
    content: `
      <section>
        <p>Access your custom agency workspace, ad performance dashboards, project milestones, and real-time analytics.</p>
      </section>
    `,
  },
];

const indexPath = path.join(distDir, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('dist/index.html not found! Run vite build first.');
  process.exit(1);
}

const templateHtml = fs.readFileSync(indexPath, 'utf8');

routes.forEach((route) => {
  let html = templateHtml;

  html = html.replace(/<title>.*?<\/title>/s, `<title>${route.title}</title>`);
  html = html.replace(
    /<meta name="description" content=".*?" \/>/s,
    `<meta name="description" content="${route.description}" />`
  );
  html = html.replace(
    /<meta property="og:title" content=".*?" \/>/s,
    `<meta property="og:title" content="${route.title}" />`
  );
  html = html.replace(
    /<meta property="og:description" content=".*?" \/>/s,
    `<meta property="og:description" content="${route.description}" />`
  );
  html = html.replace(
    /<meta property="og:url" content=".*?" \/>/s,
    `<meta property="og:url" content="${route.canonical}" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content=".*?" \/>/s,
    `<meta name="twitter:title" content="${route.title}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content=".*?" \/>/s,
    `<meta name="twitter:description" content="${route.description}" />`
  );

  const canonicalTag = `<link rel="canonical" href="${route.canonical}" />`;
  if (html.includes('<link rel="canonical"')) {
    html = html.replace(/<link rel="canonical" href=".*?" \/>/s, canonicalTag);
  } else {
    html = html.replace('</head>', `  ${canonicalTag}\n</head>`);
  }

  // Inject static JSON-LD schemas into <head> so crawlers and AI engines read them without JS execution
  if (Array.isArray(route.jsonLd) && route.jsonLd.length > 0) {
    const schemaScripts = route.jsonLd
      .map((schema) => `  <script type="application/ld+json">${JSON.stringify(schema)}</script>`)
      .join('\n');
    html = html.replace('</head>', `${schemaScripts}\n</head>`);
  }

  const srOnlyStyle =
    'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
  const staticRootContent = `
<div id="root">
  <div data-seo-prerender="true" style="${srOnlyStyle}">
    <header>
      <a href="/"><img src="/assets/sienvi_logo_square.png" alt="Sienvi AI Automation Agency Logo" width="60" height="60" /></a>
      <nav>
        <a href="/">Home</a>
        <a href="/services/ai-automation-agency">AI Automation Agency</a>
        <a href="/services/aeo-ai-search-optimization">AEO &amp; AI Search Optimization</a>
        <a href="/services/ai-chatbot-ecommerce">AI Chatbots for E-Commerce</a>
        <a href="/ugc-ai-influencer">AI UGC &amp; Influencer Video</a>
        <a href="/services/amazon-ppc-paid-ads-agency">Amazon PPC &amp; Paid Ads</a>
        <a href="/services/custom-web-shopify-lms-development">Shopify, Web &amp; LMS Dev</a>
        <a href="/select-services">Packages</a>
        <a href="/referral">Referral Program</a>
      </nav>
    </header>
    <main>
      <h1>${route.h1}</h1>
      ${route.content}
    </main>
    <footer>
      <p>© 2015-2026 Sienvi Agency. AI Automation Agency, AEO &amp; SEO, Paid Ads, and Custom Web Development.</p>
    </footer>
  </div>
</div>`;

  html = html.replace(/<div id="root"><\/div>/s, staticRootContent);

  if (route.path === '') {
    fs.writeFileSync(indexPath, html, 'utf8');
    console.log(`[SEO Prerender] Pre-rendered root dist/index.html (${route.title})`);
  } else {
    const targetDir = path.join(distDir, route.path);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const targetFilePath = path.join(targetDir, 'index.html');
    fs.writeFileSync(targetFilePath, html, 'utf8');
    console.log(`[SEO Prerender] Pre-rendered dist/${route.path}/index.html (${route.title})`);
  }
});

console.log(`[SEO Prerender] All ${routes.length} public pages pre-rendered successfully!`);
