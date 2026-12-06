import React from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, leftIcon, rightElement, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]"
          >
            {label}
            {props.required && <span className="ml-0.5 text-[var(--danger)]">*</span>}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3 text-[var(--text-muted)]">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className={cn(
              'h-11 sm:h-9 w-full rounded-[8px] border bg-[var(--bg-main)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 focus:border-[var(--accent)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
              leftIcon && 'pl-9',
              rightElement && 'pr-10',
              error
                ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                : 'border-[var(--border-strong)]',
              className,
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute right-2 flex items-center">{rightElement}</div>
          )}
        </div>
        {error && (
          <p id={errorId} role="alert" className="mt-1 text-[12px] text-[var(--danger)]">
            {error}
          </p>
        )}
        {!error && hint && <p className="mt-1 text-[12px] text-[var(--text-muted)]">{hint}</p>}
      </div>
    );
  },
);
Input.displayName = 'Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, hint, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    const errorId = `${selectId}-error`;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]"
          >
            {label}
            {props.required && <span className="ml-0.5 text-[var(--danger)]">*</span>}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'h-11 sm:h-9 w-full rounded-[8px] border bg-[var(--bg-main)] px-3 text-[13px] text-[var(--text-primary)] transition-colors duration-150 focus:border-[var(--accent)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
            error
              ? 'border-[var(--danger)] focus:border-[var(--danger)]'
              : 'border-[var(--border-strong)]',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        {error && (
          <p id={errorId} role="alert" className="mt-1 text-[12px] text-[var(--danger)]">
            {error}
          </p>
        )}
        {!error && hint && <p className="mt-1 text-[12px] text-[var(--text-muted)]">{hint}</p>}
      </div>
    );
  },
);
Select.displayName = 'Select';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={textareaId}
            className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]"
          >
            {label}
            {props.required && <span className="ml-0.5 text-[var(--danger)]">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={Boolean(error)}
          className={cn(
            'min-h-[84px] w-full rounded-[8px] border bg-[var(--bg-main)] p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 focus:border-[var(--accent)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
            error
              ? 'border-[var(--danger)] focus:border-[var(--danger)]'
              : 'border-[var(--border-strong)]',
            className,
          )}
          {...props}
        />
        {error && (
          <p role="alert" className="mt-1 text-[12px] text-[var(--danger)]">
            {error}
          </p>
        )}
      </div>
    );
  },
);
Textarea.displayName = 'Textarea';
