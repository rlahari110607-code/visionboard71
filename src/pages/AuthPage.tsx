import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { STUDIO_IMAGES } from '../data/templates.ts';
import { GoogleMark, LanguageSelect, ThemeToggle } from '../components/ui/Controls.tsx';

export function AuthPage() {
  const { user, signingIn, loginWithGoogle, t } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  const handleGoogleSignIn = async () => {
    const logged = await loginWithGoogle();
    if (logged) navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#FAF9F6] dark:bg-[#141210] text-[#292524] dark:text-[#F5F2ED]">
      <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>DREAVIQUE</span>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSelect compact />
            <ThemeToggle />
          </div>
        </div>

        <div className="max-w-sm w-full mx-auto py-16">
          <h1 className="font-serif text-3xl sm:text-4xl leading-tight mb-3 text-stone-900 dark:text-[#FAF9F6]">
            {t('auth.title')}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed mb-8">
            {t('auth.subtitle')}
          </p>

          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1C1917] px-5 py-3 text-sm font-medium text-stone-900 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors disabled:opacity-60 shadow-xs"
          >
            <GoogleMark className="w-5 h-5" />
            <span>{signingIn ? t('auth.signingIn') : t('auth.googleBtn')}</span>
          </button>

          <p className="mt-5 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
            {t('auth.privacyNote')}
          </p>
        </div>

        <p className="text-xs text-stone-400">{t('landing.footerCopy')}</p>
      </div>

      <div className="hidden lg:block relative overflow-hidden bg-[#FFF9F0] dark:bg-[#1C1917] border-l border-stone-200 dark:border-stone-800">
        <img
          src={STUDIO_IMAGES.dreamLife}
          alt="Sunlit vision board aesthetic"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="font-serif text-3xl leading-snug mb-3">
            “Small, steady actions turn distant dreams into everyday reality.”
          </p>
          <p className="text-sm text-white/80">English · తెలుగు · हिन्दी · தமிழ்</p>
        </div>
      </div>
    </div>
  );
}
