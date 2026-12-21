import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useJourneySceneStore } from "../store/journeyScene";
import "./SceneTransition.css";

type SceneTransitionProps = {
  children: ReactNode;
};

const fragmentDuration = 280;
const fragmentStagger = 29;
const maxFragmentStagger = 261;

const fragmentSelector =
  "section, article, [data-scene-block], [class*='-hero'], .container > *";

function prepareSceneFragments(page: HTMLElement) {
  const candidates = Array.from(page.querySelectorAll<HTMLElement>(fragmentSelector));
  const fragments = candidates.filter(
    (candidate) => !candidates.some(
      (ancestor) => ancestor !== candidate && ancestor.contains(candidate),
    ),
  );

  if (fragments.length === 0) {
    let container = page.firstElementChild;
    while (
      container instanceof HTMLElement &&
      container.children.length === 1 &&
      container.firstElementChild instanceof HTMLElement
    ) {
      container = container.firstElementChild;
    }

    if (container instanceof HTMLElement) {
      fragments.push(
        ...Array.from(container.children).filter(
          (child): child is HTMLElement =>
            child instanceof HTMLElement &&
            child.tagName !== "SCRIPT" &&
            child.tagName !== "STYLE" &&
            child.getAttribute("aria-hidden") !== "true",
        ),
      );
    }
  }

  fragments.forEach((fragment, index) => {
    fragment.classList.add("scene-fragment");
    fragment.style.setProperty(
      "--scene-fragment-delay",
      `${Math.min(index * fragmentStagger, maxFragmentStagger)}ms`,
    );
    fragment.style.setProperty("--scene-fragment-x", index % 2 === 0 ? "-4vw" : "4vw");
    fragment.style.setProperty("--scene-fragment-y", index % 2 === 0 ? "-1.5vh" : "1.5vh");
    fragment.style.setProperty("--scene-fragment-rotation", index % 2 === 0 ? "-5deg" : "5deg");
    fragment.style.setProperty("--scene-fragment-tilt-x", index % 2 === 0 ? "11deg" : "-11deg");
    fragment.style.setProperty("--scene-fragment-tilt-y", index % 2 === 0 ? "-8deg" : "8deg");
  });

  return fragments;
}

function prepareTransitionFragments(page: HTMLElement | null) {
  const roots = [
    page,
    document.querySelector<HTMLElement>(".site-layout-frame > .nx-header"),
    document.querySelector<HTMLElement>(".site-layout-frame > .footer"),
  ];

  return roots
    .filter((root): root is HTMLElement => root instanceof HTMLElement)
    .flatMap(prepareSceneFragments);
}

function clearSceneFragments(fragments: HTMLElement[]) {
  fragments.forEach((fragment) => {
    fragment.classList.remove("scene-fragment");
    fragment.style.removeProperty("--scene-fragment-delay");
    fragment.style.removeProperty("--scene-fragment-x");
    fragment.style.removeProperty("--scene-fragment-y");
    fragment.style.removeProperty("--scene-fragment-rotation");
    fragment.style.removeProperty("--scene-fragment-tilt-x");
    fragment.style.removeProperty("--scene-fragment-tilt-y");
  });
}

export default function SceneTransition({ children }: SceneTransitionProps) {
  const { pathname, search } = useLocation();
  const sceneKey = `${pathname}${search}`;
  const pageRef = useRef<HTMLDivElement>(null);
  const previousSceneKey = useRef(sceneKey);
  const navigationLocked = useRef(false);
  const pendingArrival = useRef(false);
  const pendingFragments = useRef<HTMLElement[]>([]);
  const traveling = useJourneySceneStore((state) => state.traveling);

  useLayoutEffect(() => {
    if (previousSceneKey.current === sceneKey) return;
    previousSceneKey.current = sceneKey;

    const store = useJourneySceneStore.getState();
    const root = document.documentElement;
    if (!store.traveling) store.setTraveling(true);
    navigationLocked.current = true;
    root.classList.remove("ice-route-exit", "ice-route-empty");
    root.classList.remove("ice-route-arrive");
    root.classList.add("ice-route-wait");
    pendingFragments.current = prepareTransitionFragments(pageRef.current);
    pendingArrival.current = true;
  }, [sceneKey]);

  useLayoutEffect(() => {
    if (
      useJourneySceneStore.getState().traveling ||
      !pendingArrival.current
    ) {
      return;
    }

    pendingArrival.current = false;
    const root = document.documentElement;
    const fragments = pendingFragments.current;
    const staggerDuration = Math.min(
      Math.max(0, fragments.length - 1) * fragmentStagger,
      maxFragmentStagger,
    );
    root.classList.remove("ice-route-wait");
    root.classList.add("ice-route-arrive");

    const arrivalTimer = window.setTimeout(() => {
      root.classList.remove("ice-route-arrive");
      clearSceneFragments(fragments);
      pendingFragments.current = [];
      navigationLocked.current = false;
    }, fragmentDuration + staggerDuration);

    return () => window.clearTimeout(arrivalTimer);
  }, [traveling]);

  useEffect(() => {
    let replayingLink = false;
    let exitTimer: number | undefined;
    let fallbackTimer: number | undefined;
    let exitFragments: HTMLElement[] = [];

    const handleClick = (event: MouseEvent) => {
      if (
        replayingLink ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      if (navigationLocked.current) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;

      const link = target.closest<HTMLAnchorElement>("a[href]");
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;

      const destination = new URL(link.href, window.location.href);
      if (
        destination.origin !== window.location.origin ||
        (destination.pathname === pathname && destination.search === search)
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      navigationLocked.current = true;
      exitFragments = prepareTransitionFragments(pageRef.current);
      document.documentElement.classList.add("ice-route-exit");
      useJourneySceneStore.getState().setTraveling(true);

      const staggerDuration = Math.min(
        Math.max(0, exitFragments.length - 1) * fragmentStagger,
        maxFragmentStagger,
      );
      const exitDuration = fragmentDuration + staggerDuration;

      exitTimer = window.setTimeout(() => {
        replayingLink = true;
        try {
          document.documentElement.classList.add("ice-route-empty");
          link.click();
        } finally {
          replayingLink = false;
        }

        fallbackTimer = window.setTimeout(() => {
          if (window.location.pathname === destination.pathname) return;

          document.documentElement.classList.remove("ice-route-exit", "ice-route-empty");
          clearSceneFragments(exitFragments);
          useJourneySceneStore.getState().setTraveling(false);
          navigationLocked.current = false;
        }, 250);
      }, exitDuration);
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (exitTimer !== undefined) window.clearTimeout(exitTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
    };
  }, [pathname, search]);

  useEffect(() => {
    if (!pageRef.current) return;

    const targets = Array.from(
      pageRef.current.querySelectorAll<HTMLElement>(
        "section, article, aside, [data-scene-block], .container > *, .game-card, .st-section, .blog-card, .acc-card, .rank-card, .loyalty-level, .product-card",
      ),
    ).filter((target, index, all) =>
      all.filter((candidate) => candidate !== target && candidate.contains(target)).length === 0 ||
      target.classList.contains("game-card") ||
      target.classList.contains("st-section") ||
      target.classList.contains("blog-card")
    );

    targets.forEach((target, index) => {
      target.classList.add("scene-reveal");
      target.style.setProperty("--scene-reveal-delay", `${Math.min(index % 8 * 55, 385)}ms`);
    });

    if (!("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      targets.forEach((target) => {
        target.classList.remove("scene-reveal", "is-revealed");
        target.style.removeProperty("--scene-reveal-delay");
      });
    };
  }, [sceneKey]);

  return (
    <div ref={pageRef} key={sceneKey} className="scene-page">
      {children}
    </div>
  );
}
