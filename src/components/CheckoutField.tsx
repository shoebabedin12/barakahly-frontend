import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const controlClass =
  "mt-1.5 w-full rounded-xl border bg-white px-4 text-base text-dark placeholder:text-dark/45 focus:border-primary focus:outline-2 focus:outline-primary/30 dark:bg-white/5";

interface Common {
  id: string;
  label: string;
  error?: string;
  className?: string;
}

type CheckoutFieldProps =
  | (Common & { multiline?: false } & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className">)
  | (Common & { multiline: true } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "className">);

/** Label above, 16px text (so phones don't zoom in), and the error right under the field. */
export function CheckoutField({ id, label, error, className = "", multiline, ...rest }: CheckoutFieldProps) {
  const shared = {
    id,
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${id}-error` : undefined,
  };
  const border = error ? "border-danger" : "border-black/20 dark:border-white/20";

  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold text-dark">
        {label}
      </label>
      {multiline ? (
        <textarea
          {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)}
          {...shared}
          className={`${controlClass} ${border} py-3`}
        />
      ) : (
        <input {...(rest as InputHTMLAttributes<HTMLInputElement>)} {...shared} className={`${controlClass} ${border} h-13`} />
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
