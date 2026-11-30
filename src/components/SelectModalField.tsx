import React, { forwardRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CustomScrollArea } from './CustomScrollbar';

export interface SelectModalOption {
  value: string;
  label: string;
  description?: string;
}

export interface SelectModalFieldProps {
  value: string;
  options: readonly SelectModalOption[];
  onChange: (value: string) => void;
  modalTitle: string;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  allowClear?: boolean;
  clearLabel?: string;
  theme?: 'orange' | 'teal';
  size?: 'sm' | 'md';
  surface?: 'default' | 'white';
  id?: string;
  'aria-label'?: string;
  'data-testid'?: string;
}

/**
 * Custom select trigger + modal picker matching PetMood's visual identity.
 * Uses a React portal so it always renders cleanly above forms and parent modals.
 */
export const SelectModalField = forwardRef<HTMLButtonElement, SelectModalFieldProps>(
  (
    {
      value,
      options,
      onChange,
      modalTitle,
      placeholder = 'Selecione...',
      disabled = false,
      hasError = false,
      allowClear = false,
      clearLabel = 'Limpar seleção',
      theme = 'orange',
      size = 'sm',
      surface = 'default',
      id,
      'aria-label': ariaLabel,
      'data-testid': dataTestId,
    },
    ref
  ) => {
    const [open, setOpen] = useState(false);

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

    const selectedOption = options.find((opt) => opt.value === value);
    const isTeal = theme === 'teal';

    const sizeClasses =
      size === 'md'
        ? 'h-11 rounded-xl px-3 text-[14px]'
        : 'h-10 rounded-lg px-2.5 text-[13.5px]';

    const bgEnabled = isTeal || surface === 'white' ? 'bg-white' : 'bg-[#FFFDFB]';

    const triggerThemeClasses = disabled
      ? isTeal
        ? 'bg-[#EDF7F5] border-[1.5px] border-[#D2EAE5] text-[#04473B]/75 cursor-not-allowed'
        : 'bg-[#F9F2EA] border-[1.5px] border-[#EFE0D1] text-[#6E3906]/85 cursor-not-allowed'
      : hasError
        ? `${bgEnabled} border-[2.5px] border-[#E63946] focus:border-[#E63946] cursor-pointer`
        : isTeal
          ? `${bgEnabled} border-[1.5px] border-[#C5E5DF] hover:border-[#089C83] focus:border-[#089C83] cursor-pointer`
          : `${bgEnabled} border-[1.5px] border-[#EBD7C3] hover:border-[#D96B08] focus:border-[#D96B08] cursor-pointer`;

    const valueTextClass = selectedOption
      ? isTeal
        ? 'text-[#04473B] font-medium'
        : 'text-[#6E3906] font-medium'
      : isTeal
        ? 'text-[#04473B]/50'
        : 'text-[#9E8A78]';

    const chevronColor = hasError
      ? '#E63946'
      : disabled
        ? isTeal
          ? '#089C8380'
          : '#B8651B80'
        : isTeal
          ? '#089C83'
          : '#B8651B';

    const modalNode =
      open && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={modalTitle}
              onClick={(e) => {
                if (e.target === e.currentTarget) setOpen(false);
              }}
              className={`fixed inset-0 z-[75] flex items-center justify-center p-4 ${
                isTeal ? 'bg-[#042A23]/50' : 'bg-[#281402]/55'
              }`}
            >
              <div
                className={`w-full max-w-[340px] max-h-[80vh] bg-white rounded-[20px] border p-5 flex flex-col gap-3 shadow-[0_14px_34px_rgba(40,20,2,0.22)] ${
                  isTeal ? 'border-[#C5E5DF]' : 'border-[#F0DFCE]'
                }`}
              >
                <div
                  className={`shrink-0 flex justify-between items-center pb-2 border-b ${
                    isTeal ? 'border-[#D9EFEA]' : 'border-[#F0DFCE]'
                  }`}
                >
                  <h3
                    className={`text-[17px] font-bold ${
                      isTeal ? 'text-[#055C4D]' : 'text-[#8A4505]'
                    }`}
                  >
                    {modalTitle}
                  </h3>
                  <button
                    type="button"
                    aria-label={`Fechar ${modalTitle}`}
                    onClick={() => setOpen(false)}
                    className={`text-2xl leading-none cursor-pointer ${
                      isTeal ? 'text-[#077A66]' : 'text-[#B8651B]'
                    }`}
                  >
                    ×
                  </button>
                </div>

                <CustomScrollArea
                  outerClassName="flex-1 min-h-0 flex flex-col"
                  className="flex-1 min-h-0 flex flex-col gap-2"
                >
                  {options.map((opt) => {
                    const selected = value === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className={`w-full px-3.5 py-3 rounded-2xl border-[1.5px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          selected
                            ? isTeal
                              ? 'bg-[#E8F6F3] border-[#089C83]'
                              : 'bg-[#FFF3E6] border-[#D96B08]'
                            : isTeal
                              ? 'bg-[#F8FCFB] border-[#C5E5DF] hover:border-[#089C83]'
                              : 'bg-[#FFFDFB] border-[#EBD7C3] hover:border-[#D96B08]'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-[14.5px] font-bold truncate ${
                              selected
                                ? isTeal
                                  ? 'text-[#089C83]'
                                  : 'text-[#D96B08]'
                                : isTeal
                                  ? 'text-[#04473B]'
                                  : 'text-[#6E3906]'
                            }`}
                          >
                            {opt.label}
                          </p>
                          {opt.description && (
                            <p
                              className={`text-[12px] mt-0.5 leading-snug ${
                                isTeal ? 'text-[#077A66]' : 'text-[#B8651B]'
                              }`}
                            >
                              {opt.description}
                            </p>
                          )}
                        </div>
                        <span
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected
                              ? isTeal
                                ? 'bg-[#089C83] border-[#089C83] text-white'
                                : 'bg-[#D96B08] border-[#D96B08] text-white'
                              : isTeal
                                ? 'border-[#C5E5DF] bg-white'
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

                  {allowClear && value && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange('');
                        setOpen(false);
                      }}
                      className={`w-full mt-1 px-3.5 py-2.5 rounded-2xl border border-dashed text-[13px] font-semibold text-center transition-colors cursor-pointer ${
                        isTeal
                          ? 'border-[#A6DCD2] text-[#077A66] hover:bg-[#F0F9F7]'
                          : 'border-[#EBD7C3] text-[#B8651B] hover:bg-[#FFF8F1]'
                      }`}
                    >
                      {clearLabel}
                    </button>
                  )}
                </CustomScrollArea>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={`shrink-0 h-10 rounded-full border text-[13px] font-bold cursor-pointer ${
                    isTeal
                      ? 'border-[#C5E5DF] text-[#055C4D]'
                      : 'border-[#EBD7C3] text-[#8A4505]'
                  }`}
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
          ref={ref}
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={hasError || undefined}
          aria-label={ariaLabel || modalTitle}
          data-testid={dataTestId}
          onClick={() => {
            if (!disabled) setOpen(true);
          }}
          className={`w-full flex items-center justify-between gap-1.5 text-left transition-colors outline-none ${sizeClasses} ${triggerThemeClasses}`}
        >
          <span className={`truncate ${valueTextClass}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke={chevronColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
        {modalNode}
      </>
    );
  }
);

SelectModalField.displayName = 'SelectModalField';
