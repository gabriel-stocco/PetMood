import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { CustomScrollArea } from './CustomScrollbar';

export const ANIMAL_SPECIES = [
  'Cachorro',
  'Gato',
  'Roedor',
  'Ave',
  'Réptil',
  'Anfíbio',
  'Peixe',
] as const;

export interface SpeciesDropdownHandle {
  focus: (options?: { preventScroll?: boolean }) => void;
  openAndFocus: (options?: { preventScroll?: boolean }) => void;
}

interface SpeciesDropdownProps {
  value: string;
  onChange: (species: string) => void;
  placeholder?: string;
  compact?: boolean;
  disabled?: boolean;
  hasError?: boolean;
  id?: string;
}

export const SpeciesDropdown = forwardRef<SpeciesDropdownHandle, SpeciesDropdownProps>(
  (
    {
      value,
      onChange,
      placeholder = 'Selecione...',
      compact = false,
      disabled = false,
      hasError = false,
      id,
    },
    ref
  ) => {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        focus: (options) => {
          const preventScroll = options?.preventScroll ?? false;
          if (!preventScroll) {
            triggerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          triggerRef.current?.focus({ preventScroll });
        },
        openAndFocus: (options) => {
          const preventScroll = options?.preventScroll ?? false;
          if (!preventScroll) {
            triggerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          triggerRef.current?.focus({ preventScroll });
          if (!disabled) {
            setOpen(true);
          }
        },
      }),
      [disabled]
    );

    useEffect(() => {
      if (!open) return;

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          setOpen(false);
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [open]);

    const modalNode =
      open && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Selecionar Espécie"
              data-testid="species-dropdown-menu"
              onClick={(e) => {
                if (e.target === e.currentTarget) setOpen(false);
              }}
              className="fixed inset-0 z-[75] bg-[#281402]/55 flex items-center justify-center p-4"
            >
              <div className="w-full max-w-[340px] max-h-[80vh] bg-white rounded-[20px] border border-[#F0DFCE] p-5 flex flex-col gap-3 shadow-[0_14px_34px_rgba(40,20,2,0.22)]">
                <div className="shrink-0 flex justify-between items-center pb-2 border-b border-[#F0DFCE]">
                  <h3 className="text-[17px] font-bold text-[#8A4505]">Selecionar Espécie</h3>
                  <button
                    type="button"
                    aria-label="Fechar seleção de espécie"
                    onClick={() => setOpen(false)}
                    className="text-2xl text-[#B8651B] leading-none cursor-pointer"
                  >
                    ×
                  </button>
                </div>

                <CustomScrollArea
                  outerClassName="flex-1 min-h-0 flex flex-col"
                  className="flex-1 min-h-0 flex flex-col gap-2"
                >
                  {ANIMAL_SPECIES.map((species) => {
                    const selected = value === species;
                    return (
                      <button
                        key={species}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          onChange(species);
                          setOpen(false);
                        }}
                        className={`w-full px-3.5 py-3 rounded-2xl border-[1.5px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#FFF3E6] border-[#D96B08]'
                            : 'bg-[#FFFDFB] border-[#EBD7C3] hover:border-[#D96B08]'
                        }`}
                      >
                        <span
                          className={`text-[14.5px] font-bold truncate ${
                            selected ? 'text-[#D96B08]' : 'text-[#6E3906]'
                          }`}
                        >
                          {species}
                        </span>
                        <span
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#D96B08] border-[#D96B08] text-white'
                              : 'border-[#EBD7C3] bg-white'
                          }`}
                          aria-hidden="true"
                        >
                          {selected && (
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </CustomScrollArea>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="shrink-0 h-10 rounded-full border border-[#EBD7C3] text-[#8A4505] text-[13px] font-bold cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>,
            document.body
          )
        : null;

    return (
      <>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={hasError || undefined}
          aria-label="Espécie"
          data-testid="species-dropdown-trigger"
          onClick={() => {
            if (!disabled) setOpen(true);
          }}
          className={`w-full bg-[#FFFDFB] flex items-center justify-between text-left transition-colors disabled:opacity-60 outline-none cursor-pointer ${
            compact ? 'h-10 rounded-lg px-2.5 text-[13.5px]' : 'h-11 rounded-xl px-3 text-[14px]'
          } ${
            hasError
              ? 'border-[2.5px] border-[#E63946] focus:border-[#E63946]'
              : open
                ? 'border-[1.5px] border-[#D96B08]'
                : 'border-[1.5px] border-[#EBD7C3] hover:border-[#D96B08] focus:border-[#D96B08]'
          } ${value ? 'text-[#6E3906] font-medium' : 'text-[#9E8A78]'}`}
        >
          <span className="truncate">{value || placeholder}</span>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke={hasError ? '#E63946' : '#B8651B'}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0 ml-1.5"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
        {modalNode}
      </>
    );
  }
);

SpeciesDropdown.displayName = 'SpeciesDropdown';
