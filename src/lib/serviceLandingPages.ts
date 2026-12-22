export interface ServiceFaqItem {
  question: string;
  answer: string;
}

export interface ServiceDeliverable {
  title: string;
  description: string;
}

export interface ServiceProcessStep {
  step: string;
  title: string;
  description: string;
}

export interface ServiceLandingPageConfig {
  slug: string;
  path: string;
  navLabel: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  h1Highlight: string;
  subheadline: string;
  targetKeywords: string[];
  deliverablesHeading: string;
  deliverablesSubheading: string;
  deliverables: ServiceDeliverable[];
  process: ServiceProcessStep[];
  proof: {
    quote: string;
    author: string;
    role: string;
  };
  faqs: ServiceFaqItem[];
  relatedSlugs: string[];
}

export const SERVICE_LANDING_PAGES: ServiceLandingPageConfig[] = [
  {
    slug: "ai-automation-agency",
    path: "/services/ai-automation-agency",
    navLabel: "AI Automation Agency",
    title: "AI Automation Agency & Custom AI Agents for Business | Sienvi",
    description:
      "Partner with an AI automation agency building custom AI agents, multi-agent systems, and AI workflow automation services for e-commerce and growing businesses.",
    eyebrow: "AI Automation Agency & Consulting",
    h1: "AI Automation Agency &",
    h1Highlight: "Custom AI Workflow Systems",
    subheadline:
      "Eliminate manual bottlenecks with production-ready AI agents, multi-agent workflows, CRM and ERP integrations, and hands-on AI automation consulting built for e-commerce and service businesses.",
    targetKeywords: [
      "ai automation agency",
      "ai automation services",
      "ai automation agency services",
      "ai automation consultant",
      "ai workflow automation services",
      "ai agent development company",
      "multi-agent ai systems",
      "ai automation for ecommerce",
    ],
    deliverablesHeading: "AI Automation Services Built for Measurable ROI",
    deliverablesSubheading:
      "From single-workflow automation to full multi-agent AI systems, every build is engineered for reliability, security, and human-in-the-loop oversight.",
    deliverables: [
      {
        title: "Custom AI Agent Development",
        description:
          "Design and deploy autonomous AI agents that research leads, triage support tickets, reconcile billing, update databases, and execute repeatable SOPs across your stack.",
      },
      {
        title: "AI Workflow Automation Services",
        description:
          "Connect Shopify, Stripe, HubSpot, Slack, Google Workspace, and internal databases with deterministic guardrails so data flows automatically without manual copy-pasting.",
      },
      {
        title: "Multi-Agent AI Systems",
        description:
          "Orchestrate specialized agents for research, content creation, QA review, and executive reporting with logging, cost controls, and clear approval checkpoints.",
      },
      {
        title: "AI Automation for E-Commerce",
        description:
          "Automate product catalog enrichment, order lifecycle notifications, retention workflows, ad reporting dashboards, and customer support routing.",
      },
      {
        title: "AI Automation Consulting & Roadmapping",
        description:
          "Work directly with senior AI automation consultants to audit manual operations, prioritize high-leverage use cases, and avoid brittle no-code prototypes.",
      },
      {
        title: "Custom Data Dashboards & Operations Portals",
        description:
          "Replace scattered spreadsheets with unified KPI dashboards, project trackers, and real-time operational telemetry tailored to your leadership team.",
      },
    ],
    process: [
      {
        step: "01",
        title: "Workflow Audit & ROI Scoping",
        description:
          "We map your highest-friction manual tasks, tools, and data sources to define clear time-saved and revenue-impact targets.",
      },
      {
        step: "02",
        title: "Architecture & Prototype",
        description:
          "We architect custom AI agents and integrations with privacy guardrails, delivering a working prototype in weeks instead of quarters.",
      },
      {
        step: "03",
        title: "Production Deployment & QA",
        description:
          "Every workflow is stress-tested against edge cases, connected to monitoring logs, and launched with team training.",
      },
      {
        step: "04",
        title: "Ongoing Optimization",
        description:
          "We refine prompts, expand integrations, and track weekly performance so your AI systems compound in value as you scale.",
      },
    ],
    proof: {
      quote:
        "Working with Sienvi has been a game-changer for my business. They automated my entire marketing across Amazon, Facebook, and Google, and streamlined my workflows, logistics, and sales too. The systems they built are smart, fast, and powered by real-time AI tools.",
      author: "Rafael Vélez",
      role: "Founder of Max Reach Tools",
    },
    faqs: [
      {
        question: "What do AI automation agencies do?",
        answer:
          "An AI automation agency audits repetitive operational, marketing, and customer-facing processes and builds custom AI agents, LLM-powered assistants, and API workflow integrations that execute those tasks automatically with human oversight.",
      },
      {
        question: "What workflows can an AI automation agency automate for e-commerce and small businesses?",
        answer:
          "Common high-ROI automations include 24/7 Shopify AI customer support chatbots, automated ad and SEO reporting dashboards, CRM lead enrichment and follow-up, inventory and order notifications, content production pipelines, and internal SOP execution.",
      },
      {
        question: "How much do AI automation agency services cost?",
        answer:
          "Pricing is custom-scoped based on system complexity, integrations, and ongoing support needs—ranging from focused single-workflow builds to full monthly AI automation and growth retainers.",
      },
      {
        question: "How fast can Sienvi deploy a working AI agent or workflow?",
        answer:
          "Most clients move from scoping call to a live working prototype within 2 to 4 weeks, followed by iterative hardening, team onboarding, and ongoing optimization.",
      },
    ],
    relatedSlugs: [
      "ai-chatbot-ecommerce",
      "aeo-ai-search-optimization",
      "custom-web-shopify-lms-development",
    ],
  },
  {
    slug: "aeo-ai-search-optimization",
    path: "/services/aeo-ai-search-optimization",
    navLabel: "AEO & AI Search Optimization",
    title: "AEO Agency & AI Search Optimization Services (GEO & SEO) | Sienvi",
    description:
      "Rank in Google Search, ChatGPT, Perplexity, and Google AI Overviews with our AEO agency, generative engine optimization (GEO), and technical AI SEO services.",
    eyebrow: "AEO, GEO & AI Search Visibility",
    h1: "AEO Agency &",
    h1Highlight: "AI Search Optimization Services",
    subheadline:
      "Capture high-intent buyers across traditional Google search and AI answer engines—including ChatGPT, Perplexity, Gemini, and Google AI Overviews—with structured entity SEO, authoritative content, and technical schema.",
    targetKeywords: [
      "aeo agency",
      "aeo services",
      "answer engine optimization services",
      "ai search optimization services",
      "generative engine optimization services",
      "ai visibility agency",
      "ai seo agency",
      "llm seo agency",
    ],
    deliverablesHeading: "Answer Engine Optimization (AEO) & Technical SEO Stack",
    deliverablesSubheading:
      "We combine proven technical SEO fundamentals with modern Answer Engine Optimization (AEO) and Generative Engine Optimization (GEO) so search engines and LLMs cite your brand.",
    deliverables: [
      {
        title: "Answer Engine Optimization (AEO) Architecture",
        description:
          "Structure service pages, FAQs, comparison tables, and direct-answer blocks so ChatGPT, Perplexity, Claude, and Google AI Overviews extract and cite your brand accurately.",
      },
      {
        title: "Generative Engine Optimization (GEO) Content",
        description:
          "Publish evidence-backed guides, buyer-intent service pages, and People Also Ask answers engineered around real search prompts uncovered via Ubersuggest and AnswerThePublic.",
      },
      {
        title: "Technical SEO, Prerendering & Crawler Access",
        description:
          "Ensure fast Core Web Vitals, clean canonicals, XML sitemaps, server/static prerendering, and explicit crawler accessibility for Googlebot, Bingbot, GPTBot, and PerplexityBot.",
      },
      {
        title: "Structured JSON-LD Schema Markup",
        description:
          "Implement validated Organization, Service, Product, FAQPage, and BreadcrumbList schema to disambiguate your brand entities for search and AI knowledge graphs.",
      },
      {
        title: "Weekly Rank Tracking & Keyword Expansion",
        description:
          "Track non-branded commercial keywords every week, prune non-performing targets, and continuously expand into winnable low-difficulty service queries.",
      },
      {
        title: "Authority & Quality Backlink Strategy",
        description:
          "Build relevant domain authority through digital PR, partner citations, and niche placements that strengthen both Google rankings and LLM brand trust.",
      },
    ],
    process: [
      {
        step: "01",
        title: "Search & AI Visibility Audit",
        description:
          "We benchmark your current Google rankings, technical crawlability, schema coverage, and how ChatGPT and Perplexity currently describe your category.",
      },
      {
        step: "02",
        title: "Non-Branded Keyword & Prompt Mapping",
        description:
          "We identify winnable, buyer-intent non-branded keywords and AI prompts and map every cluster to a dedicated conversion page.",
      },
      {
        step: "03",
        title: "On-Page, Technical & Schema Deployment",
        description:
          "We ship optimized landing pages, FAQ schema, internal link graphs, and technical fixes directly to production.",
      },
      {
        step: "04",
        title: "Weekly Tracking & Iterative Growth",
        description:
          "We monitor rankings, organic traffic, and AI citations weekly and publish targeted content updates to compound visibility.",
      },
    ],
    proof: {
      quote:
        "Sienvi doesn't just deliver assets, they help shape direction, spot gaps, and elevate the brand with every cycle. Their strategic input and execution have been top-tier every step of the way.",
      author: "Timothy Montgomery",
      role: "OxiSureTech",
    },
    faqs: [
      {
        question: "What is Answer Engine Optimization (AEO)?",
        answer:
          "Answer Engine Optimization (AEO) is the practice of structuring your website's content, entities, FAQs, and JSON-LD schema so AI search tools—such as ChatGPT, Perplexity, Gemini, and Google AI Overviews—select and cite your business as the authoritative answer.",
      },
      {
        question: "How is AEO / GEO different from traditional SEO?",
        answer:
          "Traditional SEO focuses on ranking web pages in Google's blue-link results, while AEO and Generative Engine Optimization (GEO) ensure your brand is also retrieved, understood, and cited directly inside AI-generated answers. Sienvi executes both together so one strategy drives both channels.",
      },
      {
        question: "How long do AI search optimization and AEO services take to show results?",
        answer:
          "Technical fixes, prerendering, and schema improvements are indexed within days to weeks, while non-branded keyword rankings and AI citations typically build measurable momentum over 60 to 120 days of consistent execution.",
      },
      {
        question: "Does Sienvi handle both e-commerce and B2B AEO/SEO?",
        answer:
          "Yes. We optimize Shopify stores, B2B portals, SaaS sites, and service businesses with tailored non-branded keyword architectures, technical SEO, and AEO-ready content.",
      },
    ],
    relatedSlugs: [
      "ai-automation-agency",
      "custom-web-shopify-lms-development",
      "amazon-ppc-paid-ads-agency",
    ],
  },
  {
    slug: "ai-chatbot-ecommerce",
    path: "/services/ai-chatbot-ecommerce",
    navLabel: "AI Chatbots for E-Commerce",
    title: "AI Chatbot Agency & Custom AI Chatbot for E-Commerce | Sienvi",
    description:
      "Deploy a branded AI chatbot for Shopify and e-commerce stores. Our AI chatbot agency builds 24/7 AI assistants trained on your catalog, FAQs, and order policies.",
    eyebrow: "Custom AI Assistants & Support Bots",
    h1: "AI Chatbot Agency &",
    h1Highlight: "AI Chatbots for E-Commerce",
    subheadline:
      "Turn store visitors into buyers around the clock with a custom AI chatbot trained on your exact products, brand voice, shipping policies, and customer support knowledge base.",
    targetKeywords: [
      "ai chatbot agency",
      "ai chatbot for ecommerce",
      "ecommerce ai chatbot",
      "ai chatbot development",
      "shopify marketing agency",
    ],
    deliverablesHeading: "Branded AI Assistants Engineered to Convert & Support",
    deliverablesSubheading:
      "No generic robotic widgets—we build governed, on-brand AI assistants integrated directly into your storefront, CRM, and support workflows.",
    deliverables: [
      {
        title: "Shopify & E-Commerce AI Shopping Assistant",
        description:
          "Recommend the right products, answer sizing or compatibility questions, handle pre-purchase objections, and guide shoppers directly to checkout.",
      },
      {
        title: "Brand-Voice Calibrated Persona",
        description:
          "Train your AI assistant to sound unmistakably like your brand—whether playful, clinical, or luxury—with strict accuracy rules and zero hallucinations.",
      },
      {
        title: "Knowledge Base & Policy Ingestion",
        description:
          "Sync product catalogs, FAQs, shipping rules, warranty terms, and help docs so answers stay accurate as your inventory and policies change.",
      },
      {
        title: "Automated Support Deflection & Escalation",
        description:
          "Resolve routine WISMO, returns, and product-care inquiries instantly while seamlessly escalating complex cases to your human support team.",
      },
      {
        title: "Lead Capture & CRM Sync",
        description:
          "Qualify B2B and wholesale leads in chat, book strategy calls, and push conversation summaries directly into your CRM or email inbox.",
      },
      {
        title: "Safety, Privacy & Ongoing QA Testing",
        description:
          "Every assistant ships with prompt-injection safeguards, compliance guardrails, live conversation auditing, and continuous accuracy tuning.",
      },
    ],
    process: [
      {
        step: "01",
        title: "Brand Voice & Knowledge Ingestion",
        description:
          "We ingest your product catalog, FAQs, policies, and past support transcripts to build a grounded source of truth.",
      },
      {
        step: "02",
        title: "Assistant Design & Guardrails",
        description:
          "We configure tool actions, product links, escalation paths, and strict compliance guardrails so the bot never invents policies or prices.",
      },
      {
        step: "03",
        title: "Customer-Side QA Testing",
        description:
          "We test real buyer scenarios across desktop and mobile before embedding the assistant on your Shopify or custom site.",
      },
      {
        step: "04",
        title: "Continuous Learning & Tuning",
        description:
          "We review live chats, fill knowledge gaps, and optimize product recommendation flows to lift conversion rate.",
      },
    ],
    proof: {
      quote:
        "In less than a month, we went from 'just an idea' to a working prototype of MelBot, our branded AI assistant that captures our snarky voice perfectly. If you are serious about automating and scaling with AI while keeping your brand's personality intact, Sienvi are the ones you want on your side.",
      author: "Mel Goodson",
      role: "Founder of Snarky Ventures",
    },
    faqs: [
      {
        question: "How does an AI chatbot for e-commerce increase sales?",
        answer:
          "An e-commerce AI chatbot answers pre-purchase questions in seconds, recommends matching products based on customer needs, explains shipping and return policies clearly, and removes friction right before checkout—24/7.",
      },
      {
        question: "Can Sienvi integrate a custom AI chatbot with Shopify?",
        answer:
          "Yes. We build and embed custom AI assistants directly on Shopify storefronts, syncing your product catalog, FAQs, store policies, and support handoff workflows.",
      },
      {
        question: "How do you prevent an AI chatbot from giving wrong answers?",
        answer:
          "We ground responses strictly in your approved knowledge base and policies, enforce refusal and escalation rules for unknown questions, and run thorough customer-side QA testing before launch.",
      },
      {
        question: "Can the AI chatbot match our brand's tone of voice?",
        answer:
          "Absolutely. Every assistant is calibrated to your brand guidelines and voice—from playful D2C brands to professional B2B and healthcare-adjacent companies.",
      },
    ],
    relatedSlugs: [
      "ai-automation-agency",
      "custom-web-shopify-lms-development",
      "amazon-ppc-paid-ads-agency",
    ],
  },
  {
    slug: "amazon-ppc-paid-ads-agency",
    path: "/services/amazon-ppc-paid-ads-agency",
    navLabel: "Amazon PPC & Paid Ads",
    title: "Amazon Ads Agency, Amazon PPC Management & Paid Social | Sienvi",
    description:
      "Scale profitable acquisition with our Amazon ads agency, Amazon PPC management services, Meta & TikTok paid social campaigns, and social media automation.",
    eyebrow: "Full-Funnel Paid Acquisition & Social",
    h1: "Amazon Ads, PPC Management &",
    h1Highlight: "Paid Social Agency",
    subheadline:
      "Drive measurable ROAS and lower ACoS across Amazon PPC, Meta Ads, TikTok Ads, Google Ads, and automated social media channels—backed by real-time analytics and high-converting creative.",
    targetKeywords: [
      "amazon ads agency",
      "amazon ppc management",
      "amazon ppc management services",
      "amazon ppc agency",
      "amazon a+ content design",
      "paid social agency",
      "meta ads agency",
      "tiktok ads agency",
      "social media management services",
    ],
    deliverablesHeading: "Omnichannel Paid Media & Amazon Growth Services",
    deliverablesSubheading:
      "Select a single channel or bundle 3+ ad platforms with our Social Media Suite and AI UGC Video Lab for compounding creative and conversion performance.",
    deliverables: [
      {
        title: "Amazon PPC Management Services",
        description:
          "Full-funnel Sponsored Products, Sponsored Brands, and Sponsored Display campaign architecture, search-term harvesting, negative keyword sculpting, and ACoS/TACoS optimization.",
      },
      {
        title: "Amazon A+ Content & Listing Conversion",
        description:
          "High-converting Amazon A+ Content design, Brand Story modules, storefront optimization, and infographic guidance engineered to maximize listing conversion rate.",
      },
      {
        title: "Meta Ads Agency (Facebook & Instagram)",
        description:
          "Structured prospecting, retargeting, Advantage+ shopping campaigns, and rapid creative testing built for e-commerce and lead generation brands.",
      },
      {
        title: "TikTok, YouTube & Google Ads Management",
        description:
          "Capture high-intent search demand on Google Shopping & Search while scaling thumb-stopping short-form video ads on TikTok and YouTube.",
      },
      {
        title: "Social Media Management & Automation",
        description:
          "Consistent multi-platform content creation, AI-assisted copy and visual production, cross-channel scheduling, and active community management.",
      },
      {
        title: "Transparent Analytics & Weekly Optimization",
        description:
          "Monitor spend, ROAS, ACoS, and conversion trends clearly with weekly executive updates and continuous bid and creative iteration.",
      },
    ],
    process: [
      {
        step: "01",
        title: "Ad Account & Unit Economics Audit",
        description:
          "We audit historical campaigns, wasted ad spend, product margins, and conversion funnels across Amazon and paid social.",
      },
      {
        step: "02",
        title: "Campaign Architecture & Creative Briefs",
        description:
          "We rebuild clean campaign structures paired with winning hook angles, UGC creatives, and listing/landing-page upgrades.",
      },
      {
        step: "03",
        title: "Launch & Signal Optimization",
        description:
          "We deploy structured tests, prune non-converting search terms and audiences, and reallocate budget toward profitable winners.",
      },
      {
        step: "04",
        title: "Scale & Omnichannel Expansion",
        description:
          "Once target ROAS/TACoS is locked in, we scale winning campaigns across complementary channels like Google, Meta, TikTok, and Amazon.",
      },
    ],
    proof: {
      quote:
        "Sienvi has been a fantastic partner for our social media needs. They helped grow our online presence with creative, effective content and a strong sense of strategy. Communication is always smooth and reliable.",
      author: "Michael Teng",
      role: "Owner of BC Floors",
    },
    faqs: [
      {
        question: "What is included in your Amazon PPC management services?",
        answer:
          "Our Amazon PPC management covers campaign structure and setup, keyword research and search-term harvesting, negative keyword pruning, daily bid optimization, Sponsored Products/Brands/Display management, and TACoS-focused performance reporting.",
      },
      {
        question: "Can we combine Amazon Ads with Meta Ads, TikTok Ads, or Google Ads?",
        answer:
          "Yes. Our per-channel Advertising Package lets you start with a single channel or bundle 3+ channels (Amazon, Google, Meta, TikTok, YouTube, LinkedIn, Reddit) with bundle savings and unified reporting.",
      },
      {
        question: "Do you also create the ad creatives and UGC videos?",
        answer:
          "Yes. You can pair our paid media management with our Social Media Suite and UGC AI Influencer & Video Lab for rapid multi-hook ad creative testing without studio delays.",
      },
      {
        question: "How do you measure paid advertising success?",
        answer:
          "We focus on profitable business metrics—ROAS, MER, ACoS/TACoS, qualified lead cost, and net contribution margin—rather than vanity impressions.",
      },
    ],
    relatedSlugs: [
      "ai-automation-agency",
      "aeo-ai-search-optimization",
      "ai-chatbot-ecommerce",
    ],
  },
  {
    slug: "custom-web-shopify-lms-development",
    path: "/services/custom-web-shopify-lms-development",
    navLabel: "Web, Shopify & LMS Development",
    title: "Shopify, Custom Web & Custom LMS Development Agency | Sienvi",
    description:
      "Build high-converting storefronts and platforms with our Shopify development agency, custom web development team, and custom LMS development services.",
    eyebrow: "Web, E-Commerce & Platform Engineering",
    h1: "Shopify, Custom Web &",
    h1Highlight: "Custom LMS Development Agency",
    subheadline:
      "Launch fast, conversion-engineered websites, Shopify e-commerce stores, B2B wholesale portals, and custom learning management systems (LMS) with technical SEO and AI tools built in from day one.",
    targetKeywords: [
      "shopify development agency",
      "custom web development agency",
      "ecommerce website development agency",
      "custom lms development",
      "custom lms development services",
    ],
    deliverablesHeading: "Full-Stack Web, E-Commerce & LMS Engineering",
    deliverablesSubheading:
      "Every site and application is built for speed, conversion clarity, clean technical SEO, and seamless integration with your payments, CRM, and AI automation stack.",
    deliverables: [
      {
        title: "Shopify Development & Store Optimization",
        description:
          "Custom Shopify storefronts, theme optimization, conversion-focused product pages, B2B wholesale portals, and native AI shopping assistant integrations.",
      },
      {
        title: "Custom Website Development Agency",
        description:
          "Modern React, Next.js, and responsive web builds engineered for lightning load speeds, clean accessibility, SEO/AEO structure, and clear lead capture.",
      },
      {
        title: "Custom LMS Development Services",
        description:
          "Branded learning management systems for course creators, coaches, and enterprise training—featuring course builders, quizzes, progress tracking, and member portals.",
      },
      {
        title: "Client Portals & Web Applications",
        description:
          "Secure authentication, role-based dashboards, digital contract signing, Stripe subscription billing, and automated client onboarding portals.",
      },
      {
        title: "SEO Foundation & Analytics Instrumentation",
        description:
          "Clean semantic HTML, metadata, structured JSON-LD schema, XML sitemaps, GA4 conversion tracking, and ad pixels configured properly at launch.",
      },
      {
        title: "Training, Handoff & Ongoing Support",
        description:
          "Full documentation, team walkthroughs, and optional monthly maintenance so your site stays fast, secure, and up to date.",
      },
    ],
    process: [
      {
        step: "01",
        title: "Discovery & Technical Blueprint",
        description:
          "We define user journeys, integrations, data models, and SEO structure so every page has a clear conversion goal.",
      },
      {
        step: "02",
        title: "UI/UX Design & Interactive Preview",
        description:
          "We design sleek, mobile-first layouts tailored to your brand identity and share live staging previews early.",
      },
      {
        step: "03",
        title: "Full-Stack Build & Integration",
        description:
          "We engineer the frontend, backend, Shopify/Stripe/LMS logic, and automated workflows with strict security and QA.",
      },
      {
        step: "04",
        title: "Launch, SEO Indexing & Support",
        description:
          "We verify Core Web Vitals, analytics events, and sitemap indexing on launch day and support your team post-launch.",
      },
    ],
    proof: {
      quote:
        "They've taken on several projects for us, and every step of the process has been remarkably smooth, transparent, and collaborative. Sienvi doesn't just deliver results, they elevate your own understanding and capabilities.",
      author: "David & Cissie Pryor",
      role: "A Touch of Health / Cissie Pryor Presents",
    },
    faqs: [
      {
        question: "What does a Shopify development agency build?",
        answer:
          "We design and engineer custom Shopify storefronts, high-converting product pages, B2B wholesale portals, custom apps and integrations, technical SEO improvements, and embedded AI shopping assistants.",
      },
      {
        question: "Why choose custom LMS development over an off-the-shelf platform?",
        answer:
          "Custom LMS development gives you 100% brand ownership, zero per-seat SaaS lock-in, tailored student progress workflows, custom assessments, and direct integration with your CRM, Stripe billing, and AI tutors.",
      },
      {
        question: "Are SEO and mobile responsiveness included in your custom web development?",
        answer:
          "Yes. Every website we build ships with responsive mobile design, clean semantic headings, meta tags, structured JSON-LD schema, fast asset delivery, and analytics tracking.",
      },
      {
        question: "Can Sienvi redesign or optimize our existing website instead of starting from scratch?",
        answer:
          "Yes. We regularly audit and upgrade existing Shopify, WordPress, and custom React/web applications to fix performance issues, improve conversions, and add AI automation features.",
      },
    ],
    relatedSlugs: [
      "ai-automation-agency",
      "ai-chatbot-ecommerce",
      "aeo-ai-search-optimization",
    ],
  },
];

export const SERVICE_LANDING_PAGE_MAP: Record<string, ServiceLandingPageConfig> =
  Object.fromEntries(SERVICE_LANDING_PAGES.map((page) => [page.slug, page]));
