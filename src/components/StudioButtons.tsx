import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * The business studio's buttons (the user's request, 21 Dec 2026: the plain pills were "quite
 * routine" and didn't take on the film). The studio wears the chosen film's colours (`pageTheme`),
 * so these are drawn from the tokens: the go button is a bar of the film's lit metal, lit from
 * above, its arrow in a small disc that slides forward on hover; Back is a ring whose disc slides
 * back. The styles are `.studio-go` and `.studio-back` in src/styles.css.
 */
export function GoButton({
  arrow = true,
  icon,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { arrow?: boolean; icon?: ReactNode; children: ReactNode }) {
  return (
    <button type="button" className={`studio-go glint ${className}`} {...rest}>
      {icon}
      <span className="min-w-0 truncate">{children}</span>
      {arrow && (
        <span aria-hidden="true" className="go-disc">
          <ChevronRight className="size-[1.05rem]" strokeWidth={2.4} />
        </span>
      )}
    </button>
  );
}

export function BackButton({ className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`studio-back ${className}`} {...rest}>
      <span aria-hidden="true" className="back-disc">
        <ChevronLeft className="size-[1.05rem]" strokeWidth={2.2} />
      </span>
      Back
    </button>
  );
}
