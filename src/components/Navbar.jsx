import React from 'react';
import { Home, Settings } from 'lucide-react';

export default function Navbar({ onOpenSettings }) {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-[#FAF6EE]/85 border-b border-[#14213D]/10 no-print">
      <nav
        aria-label="Primary navigation"
        className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between"
      >
        <a
          href="#top"
          className="flex items-center gap-2.5 group focus-visible:rounded-xl"
        >
          <span className="w-9 h-9 rounded-xl bg-[#14213D] text-[#FAF6EE] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Home className="w-5 h-5 text-[#C8A24A]" />
          </span>
          <span className="font-heading text-xl font-bold tracking-tight text-[#14213D]">
            HomeLens
          </span>
        </a>

        <div className="flex items-center gap-2 sm:gap-6">
          <a
            href="#how-it-works"
            className="text-sm sm:text-base font-medium text-[#5C6B8A] hover:text-[#14213D] transition-colors px-2 py-1 rounded-lg"
          >
            How it works
          </a>
          <a
            href="#report-tool"
            className="text-sm sm:text-base font-medium text-[#5C6B8A] hover:text-[#14213D] transition-colors px-2 py-1 rounded-lg"
          >
            Report tool
          </a>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/80 hover:bg-white border border-[#14213D]/12 text-[#14213D] text-sm font-medium shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#5C6B8A]" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </nav>
    </header>
  );
}
