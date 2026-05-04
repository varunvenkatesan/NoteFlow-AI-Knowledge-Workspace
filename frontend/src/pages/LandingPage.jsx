import { Link } from 'react-router-dom';
import {
  FileText, Headphones, Youtube, Search, Sparkles,
  ArrowRight, ChevronRight, Menu, X
} from 'lucide-react';
import { useState } from 'react';
import BrandLogo, { BrandMark } from '../components/brand/BrandLogo';

const features = [
  {
    icon: Sparkles,
    title: 'Smart Note Creation',
    desc: 'Markdown-ready editor that understands your intent. AI assists with tagging, formatting, and connecting related thoughts instantly.',
  },
  {
    icon: FileText,
    title: 'Document Viewer',
    desc: 'Upload PDFs and docs. Highlight, annotate, and let AI answer questions about your files.',
  },
  {
    icon: Headphones,
    title: 'Audio Overview',
    desc: 'Transcribe meetings or voice memos with pinpoint accuracy. AI generates action items and summaries.',
  },
  {
    icon: Youtube,
    title: 'YouTube Integration',
    desc: 'Paste a link to any lecture or video. Get a time-stamped breakdown and conceptual map.',
  },
  {
    icon: Search,
    title: 'AI Q&A Search',
    desc: "Don't just search for keywords; ask your notes questions like \"What did I decide on the budget last June?\"",
  },
];

const steps = [
  { num: '1', title: 'Upload or create', desc: 'Import documents, audio, video links, or start writing directly in the distraction-free editor.' },
  { num: '2', title: 'Let AI organize', desc: 'Our models automatically categorize, tag, and summarize your content, finding patterns you might have missed.' },
  { num: '3', title: 'Chat with your data', desc: 'Ask questions, generate new content based on your library, or listen to AI-narrated overviews on the go.' },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-surface text-on-surface font-body overflow-x-hidden">
      {/* NAVBAR */}
      <nav className="fixed top-4 left-4 right-4 z-50 glass rounded-2xl border border-ghost px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <BrandLogo size="sm" />
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors">Features</a>
            <a href="#how-it-works" className="text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors">How It Works</a>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Link to="/login" className="btn-ghost text-sm">Log in</Link>
            <Link to="/signup" className="btn-primary text-sm !py-2 !px-5 flex items-center gap-1.5 no-underline">
              Get Started <ArrowRight size={16} />
            </Link>
          </div>

          {/* Mobile menu button */}
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="md:hidden p-2 rounded-lg hover:bg-surface-container-highest transition-colors cursor-pointer">
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 pb-4 border-t border-ghost pt-4 animate-slide-down">
            <div className="flex flex-col gap-3">
              <a href="#features" className="text-sm font-medium text-on-surface-variant px-3 py-2">Features</a>
              <a href="#how-it-works" className="text-sm font-medium text-on-surface-variant px-3 py-2">How It Works</a>
              <div className="flex gap-3 mt-2">
                <Link to="/login" className="btn-ghost text-sm flex-1 text-center">Log in</Link>
                <Link to="/signup" className="btn-primary text-sm flex-1 text-center no-underline">Get Started</Link>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* HERO */}
      <section className="relative pt-32 pb-20 px-6">
        {/* Background glow */}
        <div className="absolute inset-0 bg-hero-glow pointer-events-none" />
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <BrandMark size="xl" className="mx-auto mb-6 animate-slide-up delay-100" />

          <h1 className="text-display-lg font-display mb-6 animate-slide-up delay-200">
            Your second brain,{' '}
            <span className="gradient-text">powered by AI</span>
          </h1>

          <p className="text-lg text-on-surface-variant max-w-2xl mx-auto mb-10 animate-slide-up delay-300" style={{ lineHeight: '1.7' }}>
            NoteFlow curates your knowledge. Transform scattered thoughts, documents, and videos into a structured, searchable, and intelligent digital library.
          </p>

          <div className="flex items-center justify-center gap-4 animate-slide-up delay-400">
            <Link to="/signup" className="btn-primary text-base !py-3.5 !px-8 flex items-center gap-2 no-underline">
              Start <ArrowRight size={18} />
            </Link>
            <a href="#how-it-works" className="btn-secondary text-base flex items-center gap-2">
              See how it works <ChevronRight size={18} />
            </a>
          </div>
        </div>

        {/* Mock workspace card */}
        <div className="max-w-4xl mx-auto mt-16 animate-slide-up delay-400">
          <div className="glass rounded-2xl border border-ghost shadow-elevated p-1">
            <div className="bg-surface-container-lowest rounded-xl p-6 overflow-hidden">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-error/60" />
                  <div className="w-3 h-3 rounded-full bg-tertiary/60" />
                  <div className="w-3 h-3 rounded-full bg-primary/40" />
                </div>
                <div className="flex-1 h-6 bg-surface-container-low rounded-md mx-8" />
              </div>
              <div className="flex gap-4 h-64">
                {/* Sidebar mock */}
                <div className="w-48 bg-surface-container-low rounded-lg p-3 hidden md:block">
                  <div className="space-y-2">
                    <div className="h-3 bg-primary/20 rounded w-3/4" />
                    <div className="h-3 bg-surface-container-highest rounded w-full" />
                    <div className="h-3 bg-surface-container-highest rounded w-5/6" />
                    <div className="h-3 bg-surface-container-highest rounded w-4/6" />
                  </div>
                </div>
                {/* Content mock */}
                <div className="flex-1 bg-surface-container-low rounded-lg p-4 relative">
                  <div className="space-y-2 mb-4">
                    <div className="h-4 bg-surface-container-highest rounded w-2/3" />
                    <div className="h-3 bg-surface-container-highest rounded w-full" />
                    <div className="h-3 bg-surface-container-highest rounded w-5/6" />
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 bg-surface-container-lowest rounded-lg p-3 border border-ghost">
                    <p className="text-xs text-on-surface-variant italic">
                      "This research paper discusses the neurological impacts of sleep deprivation on short-term memory..."
                    </p>
                  </div>
                </div>
                {/* Chat mock */}
                <div className="w-56 bg-surface-container-low rounded-lg p-3 hidden lg:flex flex-col">
                  <div className="flex-1 space-y-3">
                    <div className="flex gap-2">
                      <BrandMark size="xs" className="!shadow-none" />
                      <div className="bg-surface-container-highest rounded-lg p-2 text-xs text-on-surface-variant flex-1">
                        AI analyzing your documents...
                      </div>
                    </div>
                  </div>
                  <div className="h-8 bg-surface-container-highest rounded-lg mt-2" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-headline-md font-display mb-4">
              Master your information stream
            </h2>
            <p className="text-on-surface-variant max-w-xl mx-auto">
              Designed for scholars, creators, and professionals who need to turn noise into clarity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feat, i) => (
              <div key={i} className="note-card group animate-slide-up" style={{ animationDelay: `${i * 80}ms`, animationFillMode: 'both' }}>
                <div className="w-10 h-10 rounded-lg bg-primary-fixed/40 flex items-center justify-center mb-4 group-hover:bg-primary-fixed/60 transition-colors">
                  <feat.icon size={20} className="text-primary" />
                </div>
                <h3 className="text-title-md font-display font-semibold mb-2">{feat.title}</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-24 px-6 bg-surface-container-low">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-headline-md font-display mb-4">
              Three steps to a clearer mind
            </h2>
            <p className="text-on-surface-variant">
              Complex technology made simple for your daily workflow.
            </p>
          </div>

          <div className="space-y-8">
            {steps.map((step, i) => (
              <div key={i} className="flex gap-6 items-start note-card animate-slide-up" style={{ animationDelay: `${i * 120}ms`, animationFillMode: 'both' }}>
                <div className="w-12 h-12 rounded-xl bg-signature-gradient flex items-center justify-center text-white font-display font-bold text-lg flex-shrink-0 shadow-ghost-lift">
                  {step.num}
                </div>
                <div>
                  <h3 className="text-title-md font-display font-semibold mb-1">{step.title}</h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-8 px-6 border-t border-ghost">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <BrandMark size="xs" className="!shadow-none" />
            <span className="text-sm text-on-surface-variant">Copyright 2024 NoteFlow AI. Curating clarity.</span>
          </div>
          <div className="flex items-center gap-6 text-sm text-on-surface-variant">
            <a href="#" className="hover:text-on-surface transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-on-surface transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-on-surface transition-colors">Twitter</a>
            <a href="#" className="hover:text-on-surface transition-colors">LinkedIn</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
