import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Globe,
  Layers,
  LineChart,
  Target,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { STUDIO_IMAGES, VISION_TEMPLATES } from '../data/templates.ts';
import { LANGUAGE_OPTIONS } from '../lib/i18n.ts';
import { TemplateCover } from '../components/Stickers.tsx';
import { ThemeToggle } from '../components/ui/Controls.tsx';
import type { LanguageCode } from '../types/models.ts';

const FAQ_ITEMS = [
  {
    q: 'Do I need to create an account or sign in?',
    a: 'No. DREAVIQUE opens directly with zero login, passwords, or popups. All your vision boards, images, goals, reminders, and settings save automatically in your browser, and you can export or restore a full JSON backup anytime in Settings.',
  },
  {
    q: 'Will changing the language translate my personal goals?',
    a: 'Never. Switching between English, Telugu, Hindi, and Tamil updates the interface, navigation, templates, and messages while keeping your own goals and notes exactly as you wrote them.',
  },
  {
    q: 'Can I upload my own images and download my vision board?',
    a: 'Yes. Upload photos directly from your device, paste HTTPS image links, or choose from the built-in studio gallery. Every board exports cleanly to PNG, PDF, or print layout.',
  },
  {
    q: 'Is my data private and kept separate from other users?',
    a: 'Yes. Each browser receives its own unique anonymous workspace identifier, and your vision boards, images, goals, and reminders stay privately inside your browser storage with zero account exposure.',
  },
];

const TESTIMONIALS = [
  {
    name: 'Ananya Reddy',
    role: 'Medical Student, Hyderabad',
    quote: 'Seeing my exam milestones beside my Dream Life board in Telugu finally made a full academic year feel calm and manageable.',
  },
  {
    name: 'Rohan Deshmukh',
    role: 'Product Designer, Pune',
    quote: 'I stopped juggling four disconnected apps. My career collage, weekly deadlines, and check-in reminders live in one peaceful place.',
  },
  {
    name: 'Meenakshi Sundaram',
    role: 'Small Business Founder, Chennai',
    quote: 'Switching between Tamil and English feels natural, and exporting our studio goals to PDF for quarterly planning takes one click.',
  },
];

export function LandingPage() {
  const { language, setLanguage, t } = useApp();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewLang, setPreviewLang] = useState<LanguageCode>(language);

  const langSamples: Record<LanguageCode, { title: string; line: string; chip: string }> = {
    en: {
      title: 'Your Dreams Deserve a Plan.',
      line: 'Goal: Finish morning run habit · 14 days left · In Progress',
      chip: 'English',
    },
    te: {
      title: 'మీ కలలకు ఒక ప్రణాళిక అవసరం.',
      line: 'లక్ష్యం: ఉదయం వ్యాయామ అలవాటు · 14 రోజులు మిగిలి ఉన్నాయి',
      chip: 'తెలుగు',
    },
    hi: {
      title: 'आपके सपनों को एक योजना चाहिए।',
      line: 'लक्ष्य: सुबह की दौड़ की आदत · 14 दिन शेष · प्रगति पर',
      chip: 'हिन्दी',
    },
    ta: {
      title: 'உங்கள் கனவுகளுக்கு ஒரு திட்டம் வேண்டும்.',
      line: 'இலக்கு: காலை ஓட்டப் பழக்கம் · 14 நாட்கள் உள்ளன',
      chip: 'தமிழ்',
    },
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#141210] text-[#292524] dark:text-[#F5F2ED]">
      {/* Top Bar Contract: 3 zones only — brand wordmark, 4 links, 1 primary CTA */}
      <header className="sticky top-0 z-40 border-b border-stone-200/70 dark:border-stone-800/80 bg-[#FAF9F6]/92 dark:bg-[#141210]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-stone-900 dark:text-[#FAF9F6] font-[var(--font-display)] whitespace-nowrap shrink-0"
          >
            DREAVIQUE
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600 dark:text-stone-300">
            <a href="#features" className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('nav.features')}
            </a>
            <a href="#templates" className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('nav.templates')}
            </a>
            <a href="#languages" className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('nav.languages')}
            </a>
            <a href="#faq" className="hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('nav.faq')}
            </a>
          </nav>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#292524] dark:bg-[#A78BFA] text-white dark:text-[#141210] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <span>{t('nav.openDashboard')}</span>
          </Link>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 space-y-6"
            >
              <p className="text-sm font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
                {t('tagline')}
              </p>

              <h1 className="font-serif text-[clamp(2.5rem,4.4vw,4rem)] leading-[1.08] tracking-tight text-stone-900 dark:text-[#FAF9F6] max-w-xl">
                {t('hero.title')}
              </h1>

              <p className="text-base sm:text-lg text-stone-600 dark:text-stone-300 leading-relaxed max-w-xl">
                {t('hero.subtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/boards"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white transition-colors whitespace-nowrap"
                >
                  <span>{t('hero.ctaPrimary')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/templates"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
                >
                  {t('hero.ctaSecondary')}
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
                >
                  {t('nav.openDashboard')}
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-xs text-stone-500 dark:text-stone-400">
                <span>{t('hero.directNote')}</span>
                <span aria-hidden="true">·</span>
                <ThemeToggle />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <div className="relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 shadow-[0_24px_60px_-24px_rgba(41,37,36,0.2)] bg-[#FFF9F0]">
                <img
                  src={STUDIO_IMAGES.hero}
                  alt="Editorial linen vision board collage with travel photos, notes, and soft lavender ribbon"
                  referrerPolicy="no-referrer"
                  className="w-full h-[360px] sm:h-[420px] object-cover"
                />
                <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1917] border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      Dream Life Vision Board
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 tabular-nums">
                      7 editable layers · Autosaved · PNG & PDF export
                    </p>
                  </div>
                  <a
                    href="#templates"
                    className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline whitespace-nowrap shrink-0"
                  >
                    10 Templates
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* How It Works */}
        <section className="border-y border-stone-200/80 dark:border-stone-800/80 bg-[#FFF9F0] dark:bg-[#181513]">
          <div className="max-w-7xl mx-auto px-6 py-16">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-10 max-w-xl">
              {t('landing.howTitle')}
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                { title: t('landing.how1Title'), desc: t('landing.how1Desc') },
                { title: t('landing.how2Title'), desc: t('landing.how2Desc') },
                { title: t('landing.how3Title'), desc: t('landing.how3Desc') },
              ].map((step) => (
                <div key={step.title} className="pt-5 border-t border-stone-300/80 dark:border-stone-700/80">
                  <h3 className="text-lg font-semibold mb-2 text-stone-900 dark:text-stone-100">
                    {step.title}
                  </h3>
                  <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Asymmetric Features Bento */}
        <section id="features" className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-3">
              {t('landing.featuresTitle')}
            </h2>
          </div>

          <div className="grid md:grid-cols-12 gap-6">
            <div className="md:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-8 flex flex-col justify-between gap-6">
              <div>
                <Layers className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD] mb-4" />
                <h3 className="text-xl font-semibold mb-2">{t('landing.feat1Title')}</h3>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed max-w-lg">
                  {t('landing.feat1Desc')}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-2">
                <img
                  src={STUDIO_IMAGES.dreamLife}
                  alt="Mediterranean terrace moodboard"
                  referrerPolicy="no-referrer"
                  className="h-28 w-full object-cover rounded-lg"
                />
                <img
                  src={STUDIO_IMAGES.career}
                  alt="Creative studio workspace"
                  referrerPolicy="no-referrer"
                  className="h-28 w-full object-cover rounded-lg"
                />
                <img
                  src={STUDIO_IMAGES.travel}
                  alt="Coastal travel dream"
                  referrerPolicy="no-referrer"
                  className="h-28 w-full object-cover rounded-lg"
                />
              </div>
            </div>

            <div className="md:col-span-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F3EFFF] dark:bg-[#231C35] p-8 flex flex-col justify-between">
              <div>
                <Target className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD] mb-4" />
                <h3 className="text-xl font-semibold mb-2">{t('landing.feat2Title')}</h3>
                <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {t('landing.feat2Desc')}
                </p>
              </div>
              <div className="mt-6 space-y-2.5 text-sm tabular-nums">
                <div className="flex justify-between py-2 border-b border-stone-900/10 dark:border-white/10">
                  <span>Complete portfolio case study</span>
                  <span className="font-medium text-[#5B21B6] dark:text-[#DDD6FE]">75%</span>
                </div>
                <div className="flex justify-between py-2 border-b border-stone-900/10 dark:border-white/10">
                  <span>Build 6-month emergency fund</span>
                  <span className="font-medium text-[#5B21B6] dark:text-[#DDD6FE]">40%</span>
                </div>
                <div className="flex justify-between py-2">
                  <span>Daily 30-min evening walk</span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-300">100%</span>
                </div>
              </div>
            </div>

            <div className="md:col-span-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FFF2E8] dark:bg-[#2A201B] p-8">
              <Bell className="w-5 h-5 text-[#B45309] dark:text-[#FFCBA4] mb-4" />
              <h3 className="text-xl font-semibold mb-2">{t('landing.feat3Title')}</h3>
              <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                {t('landing.feat3Desc')}
              </p>
            </div>

            <div className="md:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-8">
              <LineChart className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD] mb-4" />
              <h3 className="text-xl font-semibold mb-2">{t('landing.feat4Title')}</h3>
              <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed max-w-lg">
                {t('landing.feat4Desc')}
              </p>
            </div>
          </div>
        </section>

        {/* Templates Showcase */}
        <section id="templates" className="border-t border-stone-200/80 dark:border-stone-800/80 bg-[#FFF9F0]/60 dark:bg-[#171412]">
          <div className="max-w-7xl mx-auto px-6 py-20">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-2">
                  {t('landing.templatesTitle')}
                </h2>
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  {t('landing.templatesSub')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/templates')}
                className="text-sm font-medium text-[#6D28D9] dark:text-[#C4B5FD] hover:underline whitespace-nowrap"
              >
                {t('templates.title')} →
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
              {VISION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => navigate('/templates')}
                  className="group text-left rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] overflow-hidden hover:border-[#A78BFA] transition-colors flex flex-col"
                >
                  <TemplateCover template={tpl} title={t(tpl.titleKey)} />
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug mb-1">
                        {t(tpl.titleKey)}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2">
                        {t(tpl.descKey)}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Multilingual Section */}
        <section id="languages" className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <Globe className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD]" />
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                {t('landing.langTitle')}
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                {t('landing.langSub')}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      setPreviewLang(opt.code);
                      void setLanguage(opt.code);
                    }}
                    className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      previewLang === opt.code
                        ? 'border-[#6D28D9] bg-[#F3EFFF] text-[#5B21B6] dark:bg-[#2B2242] dark:text-[#DDD6FE] dark:border-[#A78BFA]'
                        : 'border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {opt.native}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-8 sm:p-10">
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400 mb-3">
                  {t('landing.langSampleLabel')} · {langSamples[previewLang].chip}
                </p>
                <p className="text-2xl sm:text-3xl font-semibold leading-snug text-stone-900 dark:text-stone-100 mb-4">
                  {langSamples[previewLang].title}
                </p>
                <p className="text-sm text-stone-600 dark:text-stone-300 pt-4 border-t border-stone-200 dark:border-stone-800">
                  {langSamples[previewLang].line}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="border-t border-stone-200/80 dark:border-stone-800/80 bg-[#FFF9F0]/60 dark:bg-[#171412]">
          <div className="max-w-7xl mx-auto px-6 py-20">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-10">
              {t('landing.testimonialsTitle')}
            </h2>
            <div className="grid md:grid-cols-3 gap-6">
              {TESTIMONIALS.map((item) => (
                <figure
                  key={item.name}
                  className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1C1917] p-6 flex flex-col justify-between"
                >
                  <blockquote className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed mb-6">
                    “{item.quote}”
                  </blockquote>
                  <figcaption className="text-xs">
                    <span className="font-semibold text-stone-900 dark:text-stone-100 block">
                      {item.name}
                    </span>
                    <span className="text-stone-500 dark:text-stone-400">{item.role}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-3xl mx-auto px-6 py-20">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-8 text-center">
            {t('landing.faqTitle')}
          </h2>
          <div className="divide-y divide-stone-200 dark:divide-stone-800 border-y border-stone-200 dark:border-stone-800">
            {FAQ_ITEMS.map((item, idx) => (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left"
                >
                  <span className="text-sm sm:text-base font-medium text-stone-900 dark:text-stone-100">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-stone-500 shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="pb-5 text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-14 text-center">
            <Link
              to="/boards"
              className="inline-flex items-center gap-2 px-7 py-3 text-sm font-medium rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white transition-colors"
            >
              <span>{t('hero.ctaPrimary')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200/80 dark:border-stone-800/80 py-10 px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-stone-500 dark:text-stone-400">
          <p>{t('landing.footerCopy')}</p>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-stone-900 dark:hover:text-stone-200">
              {t('nav.features')}
            </a>
            <Link to="/templates" className="hover:text-stone-900 dark:hover:text-stone-200">
              {t('nav.templates')}
            </Link>
            <Link to="/dashboard" className="hover:text-stone-900 dark:hover:text-stone-200">
              {t('nav.openDashboard')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
