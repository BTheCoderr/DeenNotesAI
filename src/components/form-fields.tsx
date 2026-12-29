"use client";

import { type ComponentPropsWithoutRef, type ReactNode, useId, useState } from "react";

const inputClass =
  "min-h-[48px] w-full rounded-[14px] border border-transparent bg-recessed px-4 text-base text-ink outline-none focus:border-accent";

type FieldProps = Omit<ComponentPropsWithoutRef<"input">, "id" | "onChange" | "className"> & {
  label: string;
  hint?: string;
  onChange: (value: string) => void;
};

export function TextField({ label, hint, onChange, ...input }: FieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-2 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type TextAreaProps = Omit<ComponentPropsWithoutRef<"textarea">, "id" | "onChange" | "className"> & {
  label: string;
  onChange: (value: string) => void;
};

export function TextAreaField({ label, onChange, ...input }: TextAreaProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink">
        {label}
      </label>
      <textarea
        {...input}
        id={id}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} resize-y py-3 leading-relaxed`}
      />
    </div>
  );
}

export function PasswordField({ label, hint, onChange, ...input }: Omit<FieldProps, "type">) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          {...input}
          id={id}
          type={shown ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} pr-20`}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 rounded-[14px] px-4 text-sm font-medium text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-2 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type CheckboxProps = {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

export function CheckboxField({ label, checked, disabled, onChange }: CheckboxProps) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-ink">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-accent"
      />
      {label}
    </label>
  );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="min-h-[54px] w-full rounded-full bg-accent font-display text-lg text-onAccent transition-colors hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-[14px] bg-danger/10 px-4 py-3 text-sm leading-relaxed text-danger">
      {children}
    </p>
  );
}

export const authLink =
  "font-medium text-accent underline-offset-4 hover:underline focus-visible:underline";
