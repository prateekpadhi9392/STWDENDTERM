interface BrandMonogramProps {
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMonogram({ size = 'md' }: BrandMonogramProps) {
  const dims =
    size === 'lg'
      ? 'w-12 h-12'
      : size === 'sm'
      ? 'w-8 h-8'
      : 'w-10 h-10';

  return (
    <div
      className={`${dims} rounded-xl bg-gradient-to-br from-[#641D32] to-[#401522] border border-[#C6A66B]/60 shadow-sm flex items-center justify-center shrink-0 select-none`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 36 36"
        className="w-[72%] h-[72%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M7 28V14C7 7.92487 11.9249 3 18 3C24.0751 3 29 7.92487 29 14V28"
          stroke="#C6A66B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="5"
          y1="29.5"
          x2="31"
          y2="29.5"
          stroke="#C6A66B"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <text
          x="18"
          y="22.5"
          textAnchor="middle"
          fill="#FAF8F4"
          fontSize="13.5"
          fontWeight="700"
          fontFamily="Fraunces, Georgia, serif"
          letterSpacing="0.5"
        >
          BC
        </text>
      </svg>
    </div>
  );
}
