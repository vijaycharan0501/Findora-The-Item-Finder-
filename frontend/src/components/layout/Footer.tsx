import { ShieldCheck, Sparkles } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-[#E2E8F0] bg-white py-6 text-sm text-[#64748B]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#4F46E5]" />
          <span>FINDORA – Powered by React, Supabase &amp; Google Gemini</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
          <span>Safe claim verification enabled</span>
        </div>
      </div>
    </footer>
  );
}
