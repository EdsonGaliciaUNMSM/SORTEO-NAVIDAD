import { Copy, Check, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';

interface TopBarProps {
  accessCode?: string;
  myHouseLabel?: string | null;
  muted: boolean;
  onToggleMute: () => void;
}

export function TopBar({ accessCode, myHouseLabel, muted, onToggleMute }: TopBarProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopyCode() {
    if (!accessCode) return;
    try {
      await navigator.clipboard.writeText(accessCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored quietly
    }
  }

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#D4AF37]/15 bg-[#06140E]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#F8F5EE] whitespace-nowrap shrink-0">
          Amigo Secreto 2026
        </span>

        <div className="flex items-center gap-3 shrink-0">
          {accessCode && (
            <button
              type="button"
              onClick={handleCopyCode}
              title="Copiar código de sala"
              className="flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 text-xs text-[#E7DFCD] transition-colors hover:bg-[#0D2218] focus-visible:outline-2 focus-visible:outline-[#D4AF37] whitespace-nowrap shrink-0"
            >
              {myHouseLabel && (
                <span className="hidden sm:inline text-[#A7B8AF]">{myHouseLabel} ·</span>
              )}
              <span className="font-mono tabular-nums font-semibold tracking-wider text-[#E8C766]">
                {accessCode}
              </span>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#D4AF37]/80" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#D4AF37] transition-colors hover:bg-[#0D2218] focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
          >
            {muted ? (
              <VolumeX className="h-5 w-5 text-[#A7B8AF]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-5 w-5 text-[#E8C766]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
