const STARS = [
  { top: '8%', left: '12%', delay: '0s', size: 2 },
  { top: '14%', left: '84%', delay: '1.1s', size: 3 },
  { top: '22%', left: '28%', delay: '2.2s', size: 2 },
  { top: '18%', left: '64%', delay: '0.6s', size: 2 },
  { top: '34%', left: '9%', delay: '1.8s', size: 3 },
  { top: '42%', left: '91%', delay: '2.7s', size: 2 },
  { top: '58%', left: '16%', delay: '0.4s', size: 2 },
  { top: '65%', left: '78%', delay: '1.5s', size: 3 },
  { top: '78%', left: '35%', delay: '2.9s', size: 2 },
  { top: '84%', left: '88%', delay: '0.9s', size: 2 },
  { top: '90%', left: '12%', delay: '2.1s', size: 3 },
];

export function AmbientBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute -top-40 left-1/2 h-[480px] w-[680px] -translate-x-1/2 rounded-full opacity-35 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(212,175,55,0.18) 0%, rgba(16,66,43,0.22) 45%, rgba(6,20,14,0) 75%)',
        }}
      />
      <div
        className="absolute -bottom-32 right-0 h-[380px] w-[380px] rounded-full opacity-25 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(185,28,28,0.22) 0%, rgba(6,20,14,0) 70%)',
        }}
      />
      {STARS.map((star, index) => (
        <span
          key={index}
          className="star-twinkle absolute rounded-full bg-[#F3D26A]"
          style={{
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            animationDelay: star.delay,
          }}
        />
      ))}
    </div>
  );
}
