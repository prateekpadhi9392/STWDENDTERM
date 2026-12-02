import { useState } from 'react';
import { ArrowUpRight, BarChart3, Instagram, ShieldCheck, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { OFFICIAL_INSTAGRAM } from '../lib/social';
import { BrandMonogram } from './BrandMonogram';

interface LoginScreenProps {
  loading: boolean;
  error: string;
  onSignIn: () => void;
}

const LOGIN_SCENES = [
  {
    id: 'courtyard',
    label: 'Courtyard',
    caption: 'Your Campus. Your Money. Your Future.',
    image: '/src/assets/images/campus_architecture_hero_1794979484778.jpg',
  },
  {
    id: 'library',
    label: 'Library',
    caption: 'Spend Smart. Live Better.',
    image: '/src/assets/images/campus_library_study_1794979644829.jpg',
  },
  {
    id: 'dining',
    label: 'Dining',
    caption: 'Every hostel rupee, thoughtfully accounted for.',
    image: '/src/assets/images/campus_hostel_dining_1794979645478.jpg',
  },
];

export function LoginScreen({ loading, error, onSignIn }: LoginScreenProps) {
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [failedScenes, setFailedScenes] = useState<Record<string, boolean>>({});

  const activeScene = LOGIN_SCENES[activeSceneIdx];
  const imgFailed = Boolean(failedScenes[activeScene.id]);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#29262A] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Side: Editorial Brand Identity & Google Sign-In */}
      <div className="lg:col-span-6 flex flex-col justify-between px-6 sm:px-12 lg:px-16 py-8 sm:py-12">
        {/* Top Wordmark & Instagram Link */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <BrandMonogram size="md" />
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-[#29262A] block leading-none">
                BENNETT CAMPUS
              </span>
              <span className="text-xs font-medium text-[#641D32] mt-1 block">
                STUDENT FINANCE · Greater Noida
              </span>
            </div>
          </div>

          <a
            href={OFFICIAL_INSTAGRAM.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Follow Bennett University on Instagram"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#641D32] bg-white hover:bg-[#FAF8F4] border border-[#E6E1D8] hover:border-[#C6A66B] rounded-xl transition-colors shadow-2xs shrink-0"
          >
            <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{OFFICIAL_INSTAGRAM.displayHandle}</span>
            <ArrowUpRight className="w-3 h-3 opacity-70" aria-hidden="true" />
          </a>
        </div>

        {/* Main Hero & Sign-In Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="my-10 max-w-lg"
        >
          <p className="text-xs font-semibold tracking-wide text-[#641D32] mb-3">
            Spend Smart. Live Better.
          </p>

          <h1 className="font-display text-3xl sm:text-4xl xl:text-[44px] font-bold tracking-tight text-[#29262A] leading-[1.12] text-balance mb-4">
            Your money, managed smarter.
          </h1>

          <p className="text-sm sm:text-base text-[#5C565E] leading-relaxed mb-8">
            Welcome to a smarter way of managing your campus life. Track hostel,
            mess, books, and daily ₹ expenses with clarity and control.
          </p>

          <div className="space-y-4 mb-9 border-y border-[#E6E1D8] py-6">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#641D32]/10 border border-[#641D32]/15 text-[#641D32] flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#29262A]">
                  Monthly ₹ budget &amp; real-time pacing
                </p>
                <p className="text-xs text-[#6B646D] mt-0.5">
                  Monitor remaining hostel allowance, 80% alerts, and daily spending pace.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#C6A66B]/18 border border-[#C6A66B]/35 text-[#876930] flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#29262A]">
                  Category analytics, calendar &amp; Campus Fin
                </p>
                <p className="text-xs text-[#6B646D] mt-0.5">
                  Interactive bar, line, doughnut, and calendar views with instant CSV exports.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#A6B3A1]/22 border border-[#A6B3A1]/40 text-[#4B5B47] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#29262A]">
                  Private per-student Google account sync
                </p>
                <p className="text-xs text-[#6B646D] mt-0.5">
                  Individual student records isolated and secured in your personal database.
                </p>
              </div>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-7 py-3.5 text-sm font-semibold text-[#FAF8F4] bg-[#641D32] hover:bg-[#401522] disabled:opacity-60 rounded-xl border border-[#C6A66B]/45 shadow-sm shadow-[#641D32]/20 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641D32]"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
            </button>

            {error && (
              <p role="alert" className="mt-3 text-xs font-medium text-rose-700">
                {error}
              </p>
            )}
          </div>
        </motion.div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E6E1D8]/70">
          <p className="text-xs text-[#6B646D]">
            Independent student finance companion for Bennett University hostel residents · INR (₹)
          </p>
          <a
            href={OFFICIAL_INSTAGRAM.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641D32] hover:text-[#401522] transition-colors shrink-0"
          >
            <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Instagram</span>
            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Right Side: Burgundy & Ivory Campus Photography Composition */}
      <div className="lg:col-span-6 relative min-h-[360px] lg:min-h-screen bg-[#401522] overflow-hidden">
        {!imgFailed ? (
          <img
            src={activeScene.image}
            alt={`Greater Noida university campus ${activeScene.label}`}
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedScenes((prev) => ({ ...prev, [activeScene.id]: true }))
            }
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#641D32] to-[#401522]" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#240A12]/90 via-[#401522]/30 to-transparent" />

        <div className="relative z-10 h-full flex flex-col justify-end p-8 sm:p-12 lg:p-14 text-[#FAF8F4]">
          <div className="max-w-md border-t border-[#C6A66B]/60 pt-5">
            <p className="text-xs font-semibold tracking-wider text-[#C6A66B] mb-1.5">
              BENNETT CAMPUS · STUDENT FINANCE
            </p>
            <p className="font-display text-xl sm:text-2xl font-semibold leading-snug mb-5">
              {activeScene.caption}
            </p>

            <div className="inline-flex items-center gap-1.5 p-1 bg-[#29262A]/50 backdrop-blur-sm rounded-xl border border-white/15">
              {LOGIN_SCENES.map((scene, idx) => (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => setActiveSceneIdx(idx)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    idx === activeSceneIdx
                      ? 'bg-[#FAF8F4] text-[#29262A]'
                      : 'text-[#FAF8F4]/80 hover:text-white'
                  }`}
                >
                  {scene.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
