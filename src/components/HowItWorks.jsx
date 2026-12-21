import React from 'react';
import { motion } from 'framer-motion';
import { MapPin, Camera, FileCheck2, CheckCircle2 } from 'lucide-react';

const STEPS = [
  {
    number: '01',
    title: 'Locate',
    description:
      'Enter any property address to pin it on the map, check satellite & street context, elevation, and nearby amenities.',
    icon: MapPin,
  },
  {
    number: '02',
    title: 'Upload',
    description:
      'Drop up to 10 photos of the exterior, roof, rooms, or systems. Everything is resized right in your browser.',
    icon: Camera,
  },
  {
    number: '03',
    title: 'Review & Export',
    description:
      'Get a structured 30+ field draft with evidence thumbnails and confidence scores. Edit anything and export JSON or PDF.',
    icon: FileCheck2,
  },
];

const FEATURE_CHIPS = [
  'Evidence-cited answers',
  'Confidence scores',
  'Map cross-check',
  'Editable',
  'JSON/PDF export',
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-12 sm:py-16 px-4 sm:px-6 no-print">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D] mb-3">
            How it works
          </h2>
          <p className="text-[#5C6B8A] text-base sm:text-lg max-w-xl mx-auto">
            Three calm, guided steps from address to an editable inspection draft.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className="rounded-3xl bg-white/80 backdrop-blur-md border border-[#14213D]/10 p-7 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between mb-5">
                  <span className="w-12 h-12 rounded-2xl bg-[#FAF6EE] border border-[#C8A24A]/35 flex items-center justify-center">
                    <Icon className="w-6 h-6 text-[#14213D]" />
                  </span>
                  <span className="font-heading text-sm font-semibold text-[#C8A24A] tracking-wider">
                    STEP {step.number}
                  </span>
                </div>
                <h3 className="font-heading text-xl font-bold text-[#14213D] mb-2">
                  {step.title}
                </h3>
                <p className="text-[#5C6B8A] text-sm sm:text-base leading-relaxed">
                  {step.description}
                </p>
              </motion.div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {FEATURE_CHIPS.map((chip) => (
            <span
              key={chip}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/75 backdrop-blur-sm border border-[#14213D]/10 text-sm font-medium text-[#14213D] shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-[#C8A24A]" />
              {chip}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
