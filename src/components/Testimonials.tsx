import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import TestimonialCard from "./testimonials/TestimonialCard";
import { supabase } from "@/integrations/supabase/client";

interface DisplayTestimonial {
  quote: string;
  author: string;
  position: string;
}

const featuredTestimonials: DisplayTestimonial[] = [
  {
    quote: "Working with Sienvi has been a total game-changer for my brands: Snarky Humans™, Snarky Pets™, and Blingy Bag™. In less than a month, we went from 'just an idea' to a working prototype of MelBot, our branded AI assistant that captures our snarky voice perfectly.\n\nThe team did not just talk strategy - they mapped out clear next steps, kept us focused, and got us moving. Thanks to them, we are now building a centralized dashboard for real-time analytics and streamlining VA workflows for faster, smarter advertising.\n\nWould I do this again? Absolutely. If you are serious about automating and scaling with AI (while keeping your brand's personality intact), Sienvi are the ones you want on your side.",
    author: "Mel Goodson",
    position: "Founder of Snarky Ventures"
  },
  {
    quote: "Sienvi has been a fantastic partner for our social media needs. The team is incredibly skilled - they really know what they are doing. They have helped us grow our online presence with creative, effective content and a strong sense of strategy.\n\nOn top of their expertise, they are super friendly and very easy to work with. Communication is always smooth, and they consistently go above and beyond. I highly recommend Sienvi to anyone looking for reliable, top-quality social media management.",
    author: "Michael Teng",
    position: "Owner of BC Floors"
  }
];

const Testimonials = () => {
  const [publishedTestimonials, setPublishedTestimonials] = useState<DisplayTestimonial[]>([]);

  useEffect(() => {
    let active = true;
    async function loadPublished() {
      try {
        const { data, error } = await (supabase.from as any)("client_testimonials")
          .select("testimonial_text, display_name, display_role, display_company, published_at")
          .eq("status", "published")
          .eq("publish_permission_granted", true)
          .order("published_at", { ascending: false });

        if (!active || error || !Array.isArray(data)) return;

        const mapped: DisplayTestimonial[] = data.map((row: any) => {
          const parts = [row.display_role, row.display_company].filter(Boolean);
          return {
            quote: row.testimonial_text,
            author: row.display_name,
            position: parts.join(", ") || "SIENVI Client",
          };
        });
        setPublishedTestimonials(mapped);
      } catch {
        // Keep featured testimonials if table is unavailable
      }
    }
    loadPublished();
    return () => {
      active = false;
    };
  }, []);

  const allTestimonials = [...publishedTestimonials, ...featuredTestimonials];

  return (
    <section id="testimonials" className="section-padding bg-gray-50">
      <div className="container-custom">
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: -20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Client Success Stories</h2>
          <p className="max-w-3xl mx-auto text-gray-600">
            Hear directly from our clients about their experience working with Sienvi.
          </p>
        </motion.div>

        <div className="max-w-5xl mx-auto">
          {allTestimonials.map((testimonial, index) => (
            <TestimonialCard
              key={`${testimonial.author}-${index}`}
              quote={testimonial.quote}
              author={testimonial.author}
              position={testimonial.position}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
