import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { DateInput } from "./DateInput";

export { Select } from "./Select";

const control =
  "w-full rounded-[10px] border border-ink/15 bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted shadow-[0_1px_2px_rgb(16_24_40/0.05)] " +
  "transition-[border-color,box-shadow] outline-none hover:border-ink/25 focus:border-brand-600 focus:ring-3 focus:ring-brand-100 " +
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
    // Date fields get the custom calendar popup; everything else is a plain input
    if (rest.type === "date") {
      const { type: _type, ...dateProps } = rest;
      void _type;
      return <DateInput ref={ref} className={className} controlClass={bad ? invalid : undefined} {...dateProps} />;
    }
    return <input ref={ref} className={cn(control, "h-11", bad && invalid, className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid: bad, rows = 4, ...rest }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(control, "py-3 resize-y", bad && invalid, className)} {...rest} />;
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
