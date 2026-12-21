import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useJourneySceneStore } from "../store/journeyScene";
import IceCrystal from "./IceCrystal";
import "./IceCompanion.css";

type IceCompanionContextValue = {
  setMessage: (message: string) => void;
};

type IceCompanionProviderProps = {
  children: ReactNode;
};

const IceWorldCanvas = lazy(() => import("./IceWorldCanvas"));
const IceCompanionContext = createContext<IceCompanionContextValue | null>(null);
const routeCount = 6;

function getRouteIndex(pathname: string) {
  if (pathname === "/") return 0;
  if (pathname === "/catalog") return 1;
  if (pathname.startsWith("/catalog/")) return 2;
  if (pathname.startsWith("/item/")) return 3;
  if (pathname === "/cart" || pathname === "/checkout") return 4;
  return 5;
}

function getRouteMessage(pathname: string) {
  if (pathname === "/") return "Главная точка. Листай вниз — я проведу тебя через витрину.";
  if (pathname === "/catalog") return "Сканирую сектора. Выбирай игру — я покажу короткий путь.";
  if (pathname.startsWith("/catalog/")) return "Сравни предложения и проверь детали перед переходом дальше.";
  if (pathname.startsWith("/item/")) return "Проверь статус, совместимость и условия. Спешка — плохой навигатор.";
  if (pathname === "/cart") return "Проверь свой набор. Следующая точка — оформление.";
  if (pathname === "/checkout") return "Финальная проверка маршрута. Если что — можно вернуться назад.";
  if (pathname === "/loyalty" || pathname === "/ranks") return "Тут открываются уровни и привилегии. Исследуй маршрут.";
  if (pathname.startsWith("/blog")) return "В базе знаний есть детали, которые легко пропустить. Загляни.";
  return "Я держу маршрут. Выбирай следующую точку — подстроюсь.";
}

function getRouteLabel(pathname: string) {
  if (pathname === "/") return "СТАРТ";
  if (pathname === "/catalog") return "КАТАЛОГ";
  if (pathname.startsWith("/catalog/")) return "ИГРА";
  if (pathname.startsWith("/item/")) return "ПРОДУКТ";
  if (pathname === "/cart") return "КОРЗИНА";
  if (pathname === "/checkout") return "ФИНИШ";
  return "МАРШРУТ";
}

function supportsWebGL() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
  if (context) context.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(context);
}

function IceSceneFallback() {
  return (
    <div className="ice-companion__world" aria-hidden="true">
      <div className="ice-companion__nebula ice-companion__nebula--blue" />
      <div className="ice-companion__nebula ice-companion__nebula--violet" />
      <div className="ice-companion__floor" />
      <div className="ice-companion__camera">
        <div className="ice-companion__gate ice-companion__gate--outer" />
        <div className="ice-companion__gate ice-companion__gate--inner" />
        <div className="ice-companion__shards">
          {Array.from({ length: 18 }, (_, index) => <i key={index} />)}
        </div>
        <span className="ice-companion__world-label">ICE CORE // LIVE WORLD</span>
      </div>
      <div className="ice-companion__character">
        <span className="ice-companion__character-halo" />
        <span className="ice-companion__orbit ice-companion__orbit--outer" />
        <span className="ice-companion__orbit ice-companion__orbit--inner" />
        <IceCrystal className="ice-companion__crystal" />
        <span className="ice-companion__character-label">CORE / 01</span>
      </div>
    </div>
  );
}

export function useIceCompanion() {
  return useContext(IceCompanionContext);
}

export default function IceCompanionProvider({ children }: IceCompanionProviderProps) {
  const { pathname, search } = useLocation();
  const sceneKey = `${pathname}${search}`;
  const previousSceneRef = useRef(sceneKey);
  const [message, setMessage] = useState(() => getRouteMessage(pathname));
  const [isOpen, setIsOpen] = useState(false);
  const [isArriving, setIsArriving] = useState(false);
  const [journeyProgress, setJourneyProgress] = useState(0);
  const [webGLAvailable, setWebGLAvailable] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const worldActive = useJourneySceneStore((state) => state.worldActive);
  const contextValue = useMemo(() => ({ setMessage }), [setMessage]);
  const shouldShow = !["/login", "/register", "/forgot-password", "/reset-password"].includes(pathname);

  useEffect(() => {
    setMessage(getRouteMessage(pathname));
    const sceneStore = useJourneySceneStore.getState();
    const sceneChanged = previousSceneRef.current !== sceneKey;
    if (sceneChanged) {
      previousSceneRef.current = sceneKey;
      if (webGLAvailable) {
        sceneStore.setRouteIndex((sceneStore.routeIndex + 1) % routeCount);
      } else {
        sceneStore.setRouteIndex(getRouteIndex(pathname));
        sceneStore.setTraveling(false);
      }

      setIsArriving(true);
      const timer = window.setTimeout(() => setIsArriving(false), 1000);
      return () => window.clearTimeout(timer);
    }

    sceneStore.setRouteIndex(getRouteIndex(pathname));
  }, [pathname, search]);

  useEffect(() => {
    const handlePointerLockChange = () => {
      const active = document.pointerLockElement === document.querySelector(".ice-companion__canvas canvas");
      useJourneySceneStore.getState().setWorldActive(active);
      document.documentElement.classList.toggle("ice-world-playing", active);
    };
    const handlePointerLockError = () => {
      setMessage("Режим исследования недоступен. Разреши управление мышью в этом браузере.");
      setIsOpen(true);
    };

    document.addEventListener("pointerlockchange", handlePointerLockChange);
    document.addEventListener("pointerlockerror", handlePointerLockError);
    return () => {
      document.removeEventListener("pointerlockchange", handlePointerLockChange);
      document.removeEventListener("pointerlockerror", handlePointerLockError);
      document.documentElement.classList.remove("ice-world-playing");
    };
  }, []);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateMotionPreference = () => {
      const reduce = motionPreference.matches;
      setReducedMotion(reduce);
      useJourneySceneStore.getState().setReducedMotion(reduce);
      setWebGLAvailable(supportsWebGL());
    };

    const updateJourneyProgress = () => {
      if (useJourneySceneStore.getState().worldActive) return;
      const scrollRange = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollRange > 0
        ? Math.min(1, Math.max(0, window.scrollY / scrollRange))
        : 0;
      useJourneySceneStore.getState().setProgress(progress);
      setJourneyProgress((current) => {
        const next = Math.round(progress * 20) * 5;
        return current === next ? current : next;
      });
    };

    const updatePointer = (event: PointerEvent) => {
      if (motionPreference.matches || event.pointerType === "touch") return;
      useJourneySceneStore.getState().setPointer(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1,
      );
    };

    updateMotionPreference();
    updateJourneyProgress();
    window.addEventListener("scroll", updateJourneyProgress, { passive: true });
    window.addEventListener("resize", updateJourneyProgress, { passive: true });
    window.addEventListener("pointermove", updatePointer, { passive: true });
    motionPreference.addEventListener("change", updateMotionPreference);
    return () => {
      window.removeEventListener("scroll", updateJourneyProgress);
      window.removeEventListener("resize", updateJourneyProgress);
      window.removeEventListener("pointermove", updatePointer);
      motionPreference.removeEventListener("change", updateMotionPreference);
    };
  }, []);

  const enterWorld = useCallback(() => {
      setIsOpen(false);
      const canvas = document.querySelector<HTMLCanvasElement>(".ice-companion__canvas canvas");
      const showPointerLockError = () => {
        setMessage("Браузер не включил управление мышью. Проверь разрешение Pointer Lock и попробуй снова.");
        setIsOpen(true);
      };

      if (!canvas) {
        setMessage("Сцена ещё загружается. Попробуй войти в мир через секунду.");
        setIsOpen(true);
        return;
      }

      try {
        void Promise.resolve(canvas.requestPointerLock()).catch(showPointerLockError);
      } catch {
        showPointerLockError();
      }
  }, []);

  const toggleWorld = useCallback(() => {
      if (worldActive) {
        document.exitPointerLock();
        return;
      }

      enterWorld();
  }, [enterWorld, worldActive]);

  useEffect(() => {
      window.addEventListener("ice-world-enter", enterWorld);
      return () => window.removeEventListener("ice-world-enter", enterWorld);
  }, [enterWorld]);

  return (
    <IceCompanionContext.Provider value={contextValue}>
      {children}
      {shouldShow && (
        <aside
          className={`ice-companion${isOpen ? " is-open" : ""}${isArriving ? " is-arriving" : ""}${reducedMotion ? " is-static" : ""}`}
          aria-label="Спутник ICE CORE"
        >
          {webGLAvailable ? (
            <div className="ice-companion__canvas" aria-hidden="true">
              <Suspense fallback={<IceSceneFallback />}>
                <IceWorldCanvas />
              </Suspense>
            </div>
          ) : (
            <IceSceneFallback />
          )}
          {isOpen && (
            <section className="ice-companion__panel" role="dialog" aria-label="Навигатор ICE CORE">
              <header className="ice-companion__panel-head">
                <span><i /> ICE CORE / {getRouteLabel(pathname)}</span>
                <button type="button" onClick={() => setIsOpen(false)} aria-label="Свернуть навигатор">
                  ×
                </button>
              </header>
              <p className="ice-companion__message" aria-live="polite">{message}</p>
              <div
                className="ice-companion__progress"
                role="progressbar"
                aria-label="Прогресс по текущей странице"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={journeyProgress}
              >
                <span style={{ width: `${journeyProgress}%` }} />
              </div>
              <footer className="ice-companion__panel-foot">
                <span>СИГНАЛ МАРШРУТА</span>
                <strong>{String(journeyProgress).padStart(2, "0")}%</strong>
              </footer>
              <a href="https://t.me/icecheats" target="_blank" rel="noopener noreferrer">
                Вызвать поддержку <span aria-hidden="true">↗</span>
              </a>
            </section>
          )}
          {worldActive && (
            <div className="ice-companion__world-hud" role="status">
              <span>ICECHEATS WORLD / FIELD MODE</span>
              <strong>WASD ДВИЖЕНИЕ <i /> МЫШЬ ОБЗОР <i /> SPACE ПРЫЖОК <i /> SHIFT БЕГ</strong>
            </div>
          )}
          {!worldActive && (
            <button
              type="button"
              className="ice-companion__menu-button"
              onClick={() => setIsOpen((open) => !open)}
              aria-label={isOpen ? "Свернуть навигатор ICE CORE" : "Открыть навигатор ICE CORE"}
              aria-expanded={isOpen}
            >
              HUD / {getRouteLabel(pathname)}
            </button>
          )}
          {!worldActive && (
            <p className="ice-companion__entry-hint">WASD · МЫШЬ · SPACE · SHIFT · ESC</p>
          )}
        </aside>
      )}
    </IceCompanionContext.Provider>
  );
}
