import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useJourneySceneStore } from "../store/journeyScene";
import "./SceneTransition.css";

type SceneTransitionProps = {
  children: ReactNode;
};

const travelDuration = 2300;
const fragmentDuration = 560;
const fragmentStagger = 58;
const maxFragmentStagger = 522;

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
  });

  return fragments;
}

function clearSceneFragments(fragments: HTMLElement[]) {
  fragments.forEach((fragment) => {
    fragment.classList.remove("scene-fragment");
    fragment.style.removeProperty("--scene-fragment-delay");
    fragment.style.removeProperty("--scene-fragment-x");
    fragment.style.removeProperty("--scene-fragment-y");
    fragment.style.removeProperty("--scene-fragment-rotation");
  });
}

export default function SceneTransition({ children }: SceneTransitionProps) {
  const { pathname, search } = useLocation();
  const sceneKey = `${pathname}${search}`;
  const pageRef = useRef<HTMLDivElement>(null);
  const previousSceneKey = useRef(sceneKey);
  const navigationLocked = useRef(false);

  useLayoutEffect(() => {
    if (previousSceneKey.current === sceneKey) return;
    previousSceneKey.current = sceneKey;

    const store = useJourneySceneStore.getState();
    if (!store.traveling || !pageRef.current) {
      navigationLocked.current = false;
      return;
    }

    const root = document.documentElement;
    root.classList.remove("ice-route-exit");
    root.classList.add("ice-route-arrive");
    const fragments = prepareSceneFragments(pageRef.current);
    const staggerDuration = Math.min(
      Math.max(0, fragments.length - 1) * fragmentStagger,
      maxFragmentStagger,
    );
    const travelTimer = window.setTimeout(() => {
      useJourneySceneStore.getState().setTraveling(false);
    }, travelDuration);
    const arrivalTimer = window.setTimeout(() => {
      root.classList.remove("ice-route-arrive");
      clearSceneFragments(fragments);
      navigationLocked.current = false;
    }, travelDuration + fragmentDuration + staggerDuration);

    return () => {
      window.clearTimeout(travelTimer);
      window.clearTimeout(arrivalTimer);
    };
  }, [sceneKey]);

  useEffect(() => {
    let replayingLink = false;
    let exitTimer: number | undefined;
    let fallbackTimer: number | undefined;
    let exitFragments: HTMLElement[] = [];

    const handleClick = (event: MouseEvent) => {
      if (
        navigationLocked.current ||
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
      exitFragments = pageRef.current ? prepareSceneFragments(pageRef.current) : [];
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
          link.click();
        } finally {
          replayingLink = false;
        }

        fallbackTimer = window.setTimeout(() => {
          if (window.location.pathname === destination.pathname) return;

          document.documentElement.classList.remove("ice-route-exit");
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

  return (
    <div ref={pageRef} key={sceneKey} className="scene-page">
      {children}
    </div>
  );
}
