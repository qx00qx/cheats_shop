import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties } from "react";
import "./IceIntro.css";

const introSessionKey = "ice-cheats-intro-seen";

type SnowflakeStyle = CSSProperties & {
  "--snow-drift": string;
};

const snowflakeStyles: SnowflakeStyle[] = Array.from({ length: 38 }, (_, index) => ({
  left: `${(index * 47 + 11) % 100}%`,
  width: `${2 + (index % 3)}px`,
  height: `${2 + (index % 3)}px`,
  opacity: 0.35 + (index % 5) * 0.1,
  animationDelay: `${(index % 6) * 0.05}s`,
  animationDuration: `${1.7 + (index % 4) * 0.1}s`,
  "--snow-drift": `${((index * 29) % 101) - 50}px`,
}));

export default function IceIntro() {
  const [isVisible, setIsVisible] = useState(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return !prefersReducedMotion && window.sessionStorage.getItem(introSessionKey) !== "seen";
  });
  const [isLeaving, setIsLeaving] = useState(false);
  const skipButtonRef = useRef<HTMLButtonElement>(null);
  const enterButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isVisible) return;

    window.sessionStorage.setItem(introSessionKey, "seen");
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.classList.add("ice-intro-active");
    enterButtonRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsLeaving(true);
      } else if (event.key === "Tab") {
        if (event.shiftKey && document.activeElement === enterButtonRef.current) {
          event.preventDefault();
          skipButtonRef.current?.focus();
        } else if (!event.shiftKey && document.activeElement === skipButtonRef.current) {
          event.preventDefault();
          enterButtonRef.current?.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.classList.remove("ice-intro-active");
    };
  }, [isVisible]);

  const handleAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && event.animationName === "ice-intro-exit") {
      setIsVisible(false);
    }
  };

  const enterWorld = () => {
    window.dispatchEvent(new Event("ice-world-enter"));
    setIsLeaving(true);
  };

  if (!isVisible) return null;

  return (
    <div
      className={`ice-intro ${isLeaving ? "is-leaving" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ice-intro-title"
      onAnimationEnd={handleAnimationEnd}
    >
      <div className="ice-intro__backdrop" aria-hidden="true" />
      <div className="ice-intro__snow" aria-hidden="true">
        {snowflakeStyles.map((style, index) => (
          <i className="ice-intro__snowflake" key={index} style={style} />
        ))}
      </div>

      <div className="ice-intro__brand">
        <p className="ice-intro__eyebrow">ICECHEATS WORLD / FIRST-PERSON EXPERIENCE</p>
        <h1 className="ice-intro__wordmark" id="ice-intro-title">
          <span>ICE</span>
          <span>CHEATS</span>
        </h1>
        <p className="ice-intro__signature">ENTER THE ICE WORLD</p>
        <button className="ice-intro__enter" ref={enterButtonRef} type="button" onClick={enterWorld}>
          ENTER WORLD <span aria-hidden="true">↗</span>
        </button>
      </div>

      <button
        className="ice-intro__skip"
        ref={skipButtonRef}
        type="button"
        onClick={() => setIsLeaving(true)}
      >
        Пропустить <span aria-hidden="true">↗</span>
      </button>
    </div>
  );
}
