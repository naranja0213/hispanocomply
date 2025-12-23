import Link from "next/link";
import { Zap, ShieldCheck, ClipboardList } from "lucide-react";

// Logo SVG Component (Shield + I)
function LogoIcon() {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-10 h-10"
    >
      {/* Shield shape */}
      <path
        d="M20 4L8 9V19C8 26.5 14.5 32.5 20 35C25.5 32.5 32 26.5 32 19V9L20 4Z"
        fill="#2563EB"
        stroke="#2563EB"
        strokeWidth="1.5"
      />
      {/* Letter I */}
      <path
        d="M20 14V26M20 12H20.01M20 28H20.01"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Small checkmark in bottom right */}
      <circle cx="30" cy="30" r="4" fill="#22C55E" />
      <path
        d="M28 30L29.5 31.5L32 29"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Home() {
  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-[#0B0F19] text-zinc-300 relative overflow-hidden">
      {/* Subtle radial glow behind hero */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[#2563EB]/5 rounded-full blur-3xl"></div>
      </div>

      {/* Header */}
      <header className="border-b border-white/10 relative z-10">
        <div className="mx-auto max-w-7xl px-6 py-4 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo + Brand */}
            <Link href="/" className="flex items-center gap-3">
              <LogoIcon />
              <div className="flex flex-col">
                <span className="text-xl font-semibold text-white leading-tight">IberComply</span>
                <span className="text-xs text-zinc-400 leading-tight hidden sm:block">伊贝合规</span>
              </div>
            </Link>

            {/* Navigation */}
            <nav className="flex items-center gap-4">
              <Link
                href="/autonomo/history"
                className="text-sm text-zinc-400 hover:text-white transition-colors"
              >
                查看历史
              </Link>
              <Link
                href="#docs"
                className="text-sm text-zinc-400 hover:text-white transition-colors"
              >
                Docs
              </Link>
              <Link
                href="/autonomo"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d4ed8] transition-colors"
              >
                Demo
              </Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-32 relative z-10">
        <div className="mx-auto max-w-4xl text-center">
          {/* Main Heading */}
          <h1 className="text-5xl font-semibold tracking-tight text-white sm:text-6xl lg:text-7xl">
            合规风险体检助手
          </h1>
          
          {/* Subtitle - Improved readability */}
          <p className="mt-6 text-xl leading-relaxed text-zinc-300/80 sm:text-xl max-w-2xl mx-auto">
            面向 Autónomo 与小商戶，快速识别常见税务/票据/用工风险，并给出可执行建议。
          </p>

          {/* Tags */}
          <div className="mt-6 flex items-center justify-center gap-4 text-sm text-zinc-500">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]"></span>
              匿名
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]"></span>
              10 秒出结果
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]"></span>
              自动保存历史
            </span>
          </div>

          {/* CTA Buttons */}
          <div className="mt-10 flex flex-col items-center gap-4">
            <div className="flex items-center justify-center gap-4">
              <Link
                href="/autonomo"
                className="rounded-lg bg-[#2563EB] px-6 py-3 text-base font-semibold text-white shadow-lg hover:bg-[#1d4ed8] transition-colors"
              >
                立即体检（Demo）
              </Link>
              <Link
                href="/autonomo/history"
                className="rounded-lg border border-white/20 bg-white/5 px-6 py-3 text-base font-semibold text-white hover:bg-white/10 transition-colors"
              >
                查看历史
              </Link>
            </div>
            {/* Low commitment promise */}
            <p className="text-sm text-zinc-500 mt-2">
              无需注册 · 匿名保存 · 随时清除
            </p>
          </div>

          {/* Highlights - Using lucide-react icons */}
          <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-3">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[#2563EB]/20 text-[#2563EB]">
                <Zap className="h-6 w-6" strokeWidth={2} />
              </div>
              <h3 className="text-base font-semibold text-white">10 秒出结果</h3>
              <p className="mt-2 text-sm text-zinc-400">快速评估，即时反馈</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[#2563EB]/20 text-[#2563EB]">
                <ShieldCheck className="h-6 w-6" strokeWidth={2} />
              </div>
              <h3 className="text-base font-semibold text-white">匿名保存</h3>
              <p className="mt-2 text-sm text-zinc-400">保护隐私，本地存储</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[#2563EB]/20 text-[#2563EB]">
                <ClipboardList className="h-6 w-6" strokeWidth={2} />
              </div>
              <h3 className="text-base font-semibold text-white">改善清单可落地</h3>
              <p className="mt-2 text-sm text-zinc-400">具体建议，直接执行</p>
            </div>
          </div>
        </div>
      </section>

      {/* Disclaimer Banner - More prominent */}
      <section className="mx-auto max-w-7xl px-6 pb-8 lg:px-8 relative z-10">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-6 py-4">
            <p className="text-center text-sm text-amber-200/90">
              <strong>免责声明：</strong>本工具提供一般性风险提示，不构成法律或税务意见。具体合规事项请咨询专业顾问。
            </p>
          </div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="mx-auto max-w-7xl px-6 py-20 lg:px-8 relative z-10">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center text-3xl font-semibold text-white">
            适用对象
          </h2>
          <p className="mt-4 text-center text-lg text-zinc-400">
            你將得到什麼
          </p>

          <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-3">
            {/* Card 1: Autónomo */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-6 hover:bg-white/10 transition-colors">
              <h3 className="text-xl font-semibold text-white">Autónomo</h3>
              <p className="mt-4 text-sm leading-6 text-zinc-400">
                识别税务申报、票据管理、收入申报的常见风险点。获得针对性的合规建议与改善措施。
              </p>
            </div>

            {/* Card 2: Microempresa */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-6 hover:bg-white/10 transition-colors">
              <h3 className="text-xl font-semibold text-white">Microempresa</h3>
              <p className="mt-4 text-sm leading-6 text-zinc-400">
                评估用工合规、票据链完整性、收入成本匹配度。建立规范化的内部管理流程。
              </p>
            </div>

            {/* Card 3: Gestoría */}
            <div className="rounded-xl border border-white/10 bg-white/5 p-6 hover:bg-white/10 transition-colors">
              <h3 className="text-xl font-semibold text-white">Gestoría</h3>
              <p className="mt-4 text-sm leading-6 text-zinc-400">
                为客户提供快速风险评估工具。识别潜在问题，制定合规改善方案。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 relative z-10">
        <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="text-center sm:text-left">
              <p className="text-xs text-zinc-600">
                Built by H. Naranja · Barcelona
              </p>
            </div>
            <div className="text-center sm:text-right">
              <p className="text-xs text-zinc-500">
                © {currentYear} IberComply. All rights reserved.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
