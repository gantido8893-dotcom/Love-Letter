import type { LetterConfig } from "@/lib/card";

export function Letter({
  letter,
  accent = "#b93550",
  className = "",
}: {
  letter: LetterConfig;
  accent?: string;
  className?: string;
}) {
  return (
    <article className={`letter-paper ${className}`} style={{ ["--letter-accent" as string]: accent }}>
      <div className="letter-grain" aria-hidden="true" />
      <div className="letter-fold" aria-hidden="true" />
      <span className="letter-corner letter-corner-tl" aria-hidden="true" />
      <span className="letter-corner letter-corner-br" aria-hidden="true" />

      <header className="letter-header">
        <span className="letter-kicker">A note for you</span>
        <p className="letter-salutation">Dear {letter.to || "friend"},</p>
      </header>

      <div className="letter-body">{letter.body || " "}</div>

      <footer className="letter-footer">
        {letter.date ? <p className="letter-date">{letter.date}</p> : null}
        <p className="letter-signature">{letter.from || "With love"}</p>
        <svg className="letter-flourish" viewBox="0 0 60 18" aria-hidden="true">
          <path
            d="M2 12 C14 12 16 3 26 3 C32 3 34 10 30 13 C27 15 23 12 25 9 M34 9 C38 3 44 3 48 9 C50 12 55 12 58 10"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </footer>
    </article>
  );
}
