import React, { forwardRef } from 'react';
import { getTodayISO, toDisplayDate, toISODate } from '../utils/date';

export interface DatePickerFieldProps {
  value: string;
  onChange: (displayValue: string) => void;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  allowFuture?: boolean;
  min?: string;
  max?: string;
  theme?: 'orange' | 'teal';
  size?: 'sm' | 'md';
  id?: string;
  'aria-label'?: string;
}

/**
 * Date input that always displays dates in `dd/mm/aaaa` format while overlaying
 * a real `<input type="date">` so tapping it directly opens the native Android
 * Material DatePickerDialog (and the native browser calendar on desktop/iOS).
 */
export const DatePickerField = forwardRef<HTMLInputElement, DatePickerFieldProps>(
  (
    {
      value,
      onChange,
      placeholder = 'dd/mm/aaaa',
      disabled = false,
      hasError = false,
      allowFuture = true,
      min = '1900-01-01',
      max,
      theme = 'orange',
      size = 'sm',
      id,
      'aria-label': ariaLabel,
    },
    ref
  ) => {
    const isoValue = toISODate(value) || '';
    const displayValue = toDisplayDate(value);
    const resolvedMax = max ?? (allowFuture ? '2100-12-31' : getTodayISO());

    const sizeClasses =
      size === 'md'
        ? 'h-11 rounded-xl px-3 text-[13.5px]'
        : 'h-10 rounded-lg px-2.5 text-[13px]';

    const containerThemeClasses = disabled
      ? theme === 'teal'
        ? 'bg-[#EDF7F5] border-[1.5px] border-[#D2EAE5] text-[#04473B]/75 cursor-not-allowed'
        : 'bg-[#F9F2EA] border-[1.5px] border-[#EFE0D1] text-[#6E3906]/85 cursor-not-allowed'
      : hasError
        ? theme === 'teal'
          ? 'bg-white border-[2.5px] border-[#E63946] focus-within:border-[#E63946] text-[#04473B]'
          : 'bg-[#FFFDFB] border-[2.5px] border-[#E63946] focus-within:border-[#E63946] text-[#6E3906]'
        : theme === 'teal'
          ? 'bg-white border-[1.5px] border-[#C5E5DF] focus-within:border-[#089C83] text-[#04473B]'
          : 'bg-[#FFFDFB] border-[1.5px] border-[#EBD7C3] focus-within:border-[#D96B08] text-[#6E3906]';

    const placeholderColor =
      theme === 'teal' ? 'text-[#04473B]/45' : 'text-[#6E3906]/45';
    const iconColor = disabled
      ? theme === 'teal'
        ? '#089C8380'
        : '#B8651B80'
      : theme === 'teal'
        ? '#089C83'
        : '#D96B08';

    return (
      <div
        className={`relative w-full flex items-center justify-between gap-1.5 select-none transition-colors ${sizeClasses} ${containerThemeClasses}`}
      >
        <span
          className={`truncate font-medium ${displayValue ? '' : placeholderColor}`}
          aria-hidden="true"
        >
          {displayValue || placeholder}
        </span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke={iconColor}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="shrink-0 pointer-events-none"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        <input
          ref={ref}
          id={id}
          type="date"
          value={isoValue}
          min={min}
          max={resolvedMax}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={hasError || undefined}
          onClick={(e) => {
            if (disabled) return;
            try {
              e.currentTarget.showPicker?.();
            } catch {
              // On Android WebView or older browsers, the native tap opens the picker directly.
            }
          }}
          onChange={(e) => {
            const nextIso = e.target.value;
            onChange(nextIso ? toDisplayDate(nextIso) : '');
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
      </div>
    );
  }
);

DatePickerField.displayName = 'DatePickerField';
