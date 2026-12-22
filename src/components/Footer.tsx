import { Facebook, Instagram, Linkedin } from "lucide-react";
import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="bg-plc-dark text-white">
      <div className="container-custom py-12">
        <div className="flex justify-center mb-8">
          <img
            src="/assets/sienvi_logo_square.png"
            alt="Sienvi AI Automation Agency Logo"
            className="h-[100pt] w-auto"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <h3 className="text-lg font-bold mb-4">Sienvi</h3>
            <p className="text-gray-400 text-sm mb-4">
              AI automation agency helping e-commerce brands and growing businesses scale with custom AI agents, AEO &amp; SEO, paid ads, and custom web development.
            </p>
            <div className="flex space-x-4">
              <a href="https://www.instagram.com/sienviagency/" target="_blank" rel="noopener noreferrer" aria-label="Follow Sienvi on Instagram" className="text-gray-400 hover:text-white transition-colors">
                <Instagram className="h-5 w-5" aria-hidden="true" />
              </a>
              <a href="https://www.facebook.com/profile.php?id=61581875227035" target="_blank" rel="noopener noreferrer" aria-label="Follow Sienvi on Facebook" className="text-gray-400 hover:text-white transition-colors">
                <Facebook className="h-5 w-5" aria-hidden="true" />
              </a>
              <a href="https://www.linkedin.com/in/sienvi-agency-8961b2385/" target="_blank" rel="noopener noreferrer" aria-label="Connect with Sienvi on LinkedIn" className="text-gray-400 hover:text-white transition-colors">
                <Linkedin className="h-5 w-5" aria-hidden="true" />
              </a>
              <a href="https://www.tiktok.com/@sienviagency_" target="_blank" rel="noopener noreferrer" aria-label="Follow Sienvi on TikTok" className="text-gray-400 hover:text-white transition-colors">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
                </svg>
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold mb-4">Services</h3>
            <ul className="space-y-2">
              <li><Link to="/services/ai-automation-agency" className="text-gray-400 hover:text-white transition-colors text-sm">AI Automation Agency</Link></li>
              <li><Link to="/services/aeo-ai-search-optimization" className="text-gray-400 hover:text-white transition-colors text-sm">AEO &amp; AI Search Optimization</Link></li>
              <li><Link to="/services/ai-chatbot-ecommerce" className="text-gray-400 hover:text-white transition-colors text-sm">AI Chatbots for E-Commerce</Link></li>
              <li><Link to="/ugc-ai-influencer" className="text-gray-400 hover:text-white transition-colors text-sm">AI UGC &amp; Influencer Video Lab</Link></li>
              <li><Link to="/services/amazon-ppc-paid-ads-agency" className="text-gray-400 hover:text-white transition-colors text-sm">Amazon PPC &amp; Paid Social Ads</Link></li>
              <li><Link to="/services/custom-web-shopify-lms-development" className="text-gray-400 hover:text-white transition-colors text-sm">Shopify, Web &amp; Custom LMS Dev</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg font-bold mb-4">Quick Links</h3>
            <ul className="space-y-2">
              <li><Link to="/select-services" className="text-gray-400 hover:text-white transition-colors text-sm">Custom Service Packages</Link></li>
              <li><Link to="/referral" className="text-gray-400 hover:text-white transition-colors text-sm">Referral Program</Link></li>
              <li><a href="/#about" className="text-gray-400 hover:text-white transition-colors text-sm">About Us</a></li>
              <li><a href="/#process" className="text-gray-400 hover:text-white transition-colors text-sm">Our Process</a></li>
              <li><Link to="/login" className="text-gray-400 hover:text-white transition-colors text-sm">Client Portal</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg font-bold mb-4">Contact Us</h3>
            <a href="mailto:info@sienvi.com" className="text-gray-400 hover:text-white transition-colors text-sm block mb-2">
              info@sienvi.com
            </a>
            <a
              href="https://calendar.app.google/EgRs3h4riwwpo4cs6"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline text-sm block mt-2"
            >
              Book a Strategy Call →
            </a>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-12 pt-8 flex flex-col md:flex-row justify-between items-center">
          <p className="text-gray-400 text-sm">© 2015–2026 Sienvi Agency. All rights reserved.</p>
          <div className="mt-4 md:mt-0">
            <Link to="/select-services" className="text-gray-400 hover:text-white text-sm mx-3">Services</Link>
            <a href="mailto:info@sienvi.com" className="text-gray-400 hover:text-white text-sm mx-3">Support</a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
