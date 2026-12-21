import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';

export default function Hero({ onStartReport, onTryDemo }) {
  return (
    <section id="top" className="relative pt-14 pb-16 sm:pt-20 sm:pb-24 px-4 sm:px-6 no-print">
      <div className="max-w-4xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/80 backdrop-blur-sm border border-[#C8A24A]/40 text-sm font-medium text-[#14213D] shadow-sm mb-6"
        >
          <ShieldCheck className="w-4 h-4 text-[#C8A24A]" />
          <span>Let&apos;s take a look at your home 🏡 · Drafts only</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="font-heading text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[#14213D] leading-[1.12] mb-6"
        >
          From photos to a property report in about a minute.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.16 }}
          className="text-lg sm:text-xl text-[#5C6B8A] max-w-2xl mx-auto mb-10 leading-relaxed"
        >
          AI-assisted drafts, backed by evidence. You stay in control.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.24 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <button
            type="button"
            onClick={onStartReport}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-[#14213D] text-[#FAF6EE] font-semibold text-base shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <span>Start a report</span>
            <ArrowRight className="w-4 h-4 text-[#C8A24A]" />
          </button>

          <button
            type="button"
            onClick={onTryDemo}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-white/85 backdrop-blur-sm border border-[#14213D]/15 text-[#14213D] font-semibold text-base shadow-sm hover:bg-white hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#C8A24A]" />
            <span>Try demo</span>
          </button>
        </motion.div>
      </div>
    </section>
  );
}
