import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ExpenseCategory } from '../types/expense';

interface CampusScene {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  defaultCategory: ExpenseCategory;
  suggestedAmount: number;
}

const CAMPUS_SCENES: CampusScene[] = [
  {
    id: 'courtyard',
    title: 'Academic Courtyard',
    subtitle: 'Greater Noida Campus · Hostel Block',
    image: '/src/assets/images/campus_architecture_hero_1794979484778.jpg',
    defaultCategory: 'Hostel',
    suggestedAmount: 250,
  },
  {
    id: 'library',
    title: 'Central Library Commons',
    subtitle: 'Books, Printouts & Study Material',
    image: '/src/assets/images/campus_library_study_1794979644829.jpg',
    defaultCategory: 'Books',
    suggestedAmount: 150,
  },
  {
    id: 'dining',
    title: 'Hostel Dining & Café',
    subtitle: 'Mess, Breakfast & Daily Meals',
    image: '/src/assets/images/campus_hostel_dining_1794979645478.jpg',
    defaultCategory: 'Food',
    suggestedAmount: 120,
  },
  {
    id: 'night-canteen',
    title: 'Night Canteen & Chai Bar',
    subtitle: 'Late-Night Espresso, Maggi & Snacks',
    image: '/src/assets/images/campus_night_canteen_1794981405555.jpg',
    defaultCategory: 'Food',
    suggestedAmount: 90,
  },
  {
    id: 'recreation',
    title: 'Student Recreation Lounge',
    subtitle: 'Clubs, Cinema & Weekend Outings',
    image: '/src/assets/images/campus_recreation_lounge_1794981406264.jpg',
    defaultCategory: 'Entertainment',
    suggestedAmount: 220,
  },
  {
    id: 'bookstore',
    title: 'Bookstore & Stationery',
    subtitle: 'Course Readers, Planners & Supplies',
    image: '/src/assets/images/campus_bookstore_desk_1794981407328.jpg',
    defaultCategory: 'Books',
    suggestedAmount: 350,
  },
];

interface CampusGalleryStripProps {
  onQuickSelectScene: (category: ExpenseCategory, suggestedAmount: number) => void;
}

export function CampusGalleryStrip({
  onQuickSelectScene,
}: CampusGalleryStripProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section aria-labelledby="campus-spaces-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
        <h2
          id="campus-spaces-heading"
          className="font-display text-base font-semibold text-[#1A1918]"
        >
          Bennett Campus Spaces
        </h2>
        <span className="text-xs text-[#78716C]">
          Select any campus space to prefill a quick expense entry
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CAMPUS_SCENES.map((scene) => {
          const isFailed = Boolean(failedImages[scene.id]);
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() =>
                onQuickSelectScene(scene.defaultCategory, scene.suggestedAmount)
              }
              className="group relative h-44 rounded-2xl overflow-hidden border border-[#E7E1D6] bg-[#3D0B14] text-left shadow-xs hover:border-[#C5A059] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E1423]"
            >
              {!isFailed ? (
                <img
                  src={scene.image}
                  alt={scene.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [scene.id]: true }))
                  }
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-[#6E1423] to-[#2B070E]" />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#1A0509]/85 via-[#1A0509]/30 to-transparent" />

              <div className="relative z-10 h-full p-4 flex flex-col justify-end text-[#FAF7F2]">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-[#E5C88B]">
                      {scene.subtitle}
                    </p>
                    <p className="font-display text-sm font-semibold mt-0.5">
                      {scene.title}
                    </p>
                  </div>
                  <span className="w-7 h-7 rounded-lg bg-white/15 backdrop-blur-xs flex items-center justify-center text-[#FAF7F2] group-hover:bg-[#C5A059] group-hover:text-[#1A1918] transition-colors shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
