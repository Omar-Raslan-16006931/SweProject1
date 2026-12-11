import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const control =
  "w-full rounded-[10px] border border-ink/12 bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted " +
  "transition-[border-color,box-shadow] outline-none hover:border-ink/20 focus:border-brand-600 focus:ring-3 focus:ring-brand-100 " +
  "disabled:opacity-60";

const invalid = "border-danger focus:border-danger focus:ring-red-100";

/**
 * Label + control + error/hint text. Wrap any Input / Textarea / Select:
 *
 * <Field label="Title" error={errors.title}>
 *   <Input value={title} onChange={(e) => setTitle(e.target.value)} />
 * </Field>
 */
export function Field({ label, error, hint, children, className }: { label?: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      {label && <span className="text-sm font-medium text-ink-2">{label}</span>}
      {children}
      {error ? <span role="alert" className="text-sm text-danger">{error}</span> : hint ? <span className="text-sm text-muted">{hint}</span> : null}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid: bad, ...rest }, ref) {
    return <input ref={ref} className={cn(control, "h-11", bad && invalid, className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid: bad, rows = 4, ...rest }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(control, "py-3 resize-y", bad && invalid, className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ className, invalid: bad, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cn(control, "h-11 cursor-pointer appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10", bad && invalid, className)}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
        {...rest}>
        {children}
      </select>
    );
  },
);

/** <Checkbox checked={x} onChange={...}>I accept</Checkbox> */
export function Checkbox({ children, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { children?: ReactNode }) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2.5 text-[15px] text-ink", className)}>
      <input type="checkbox" className="size-4 cursor-pointer accent-brand-600" {...rest} />
      {children}
    </label>
  );
}
