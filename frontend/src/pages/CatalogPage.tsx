import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import heroImage from "../static/img/hero.png";
import IceCrystal from "../components/IceCrystal";
import { getGameImage } from "../utils/gameCatalog";
import { applyDiscount, getCheatDiscountPercent } from "../utils/cheatPromotion";
import { fetchBackendJson, isBackendUnavailable } from "../utils/backendAvailability";
import { getDemoGames } from "../utils/demoCatalog";
import DemoModeNotice from "../components/DemoModeNotice";
import Seo from "../components/Seo";
import { SeoHeading, SeoTextBlock } from "../components/SeoPageContent";

type Game = { 
  id: number; 
  slug: string; 
  title: string; 
  image?: string;
  product_count?: number;
  min_price?: number;
  promo_discount_percent?: number;
  promo_expires_at?: string;
};

export default function CatalogPage() {
  const navigate = useNavigate();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [visibleCount, setVisibleCount] = useState(15);
  const [mascotMessage, setMascotMessage] = useState("Выбирай игру. Я проведу тебя к нужному продукту.");
  const [assistantExpanded, setAssistantExpanded] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchPinned, setSearchPinned] = useState(false);
  const [activeCarouselItem, setActiveCarouselItem] = useState("all");
  
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchPopoverRef = useRef<HTMLDivElement>(null);
  const searchCloseTimerRef = useRef<number | null>(null);

  const clearSearchCloseTimer = () => {
    if (searchCloseTimerRef.current !== null) {
      window.clearTimeout(searchCloseTimerRef.current);
      searchCloseTimerRef.current = null;
    }
  };

  useEffect(() => {
  const loadGames = async () => {
    try {
      setLoading(true);

      const data = await fetchBackendJson<Game[]>("/api/catalog/games");
      setGames(data);
    } catch (error) {
      if (isBackendUnavailable(error)) {
        console.warn("Catalog backend unavailable; displaying demo games.");
        setGames(getDemoGames());
        setDemoMode(true);
      } else {
        console.error("Failed to load games:", error);
        setGames([]);
      }
    } finally {
      setLoading(false);
    }
  };

  loadGames();
}, []);

  useEffect(() => {
    if (!assistantExpanded) return;
    const hideTimer = window.setTimeout(() => setAssistantExpanded(false), 7800);
    return () => window.clearTimeout(hideTimer);
  }, [assistantExpanded]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (
        searchPinned &&
        searchPopoverRef.current &&
        !searchPopoverRef.current.contains(event.target as Node)
      ) {
        clearSearchCloseTimer();
        setSearchPinned(false);
        setSearchOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        clearSearchCloseTimer();
        setSearchPinned(false);
        setSearchOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      clearSearchCloseTimer();
    };
  }, [searchPinned]);

  const cheatCountSuffix = (count: number): string => {
    const lastTwo = count % 100;
    const lastOne = count % 10;
    
    if (lastTwo >= 11 && lastTwo <= 19) return "предложений";
    if (lastOne === 1) return "предложение";
    if (lastOne >= 2 && lastOne <= 4) return "предложения";
    return "предложений";
  };

  const formatPrice = (price: number): string => {
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  };

  const getGameType = (game: Game): string => {
    const nameLower = game.title?.toLowerCase() ?? "";

    // Мобильные игры
    const mobileGames = ['pubg mobile', 'mobile legends', 'free fire', 'cod mobile', 'call of duty mobile', 'standoff 2'];
    for (const mobileName of mobileGames) {
      if (nameLower.includes(mobileName)) {
        return 'mobile';
      }
    }
    
    // Спуферы
    if (nameLower.includes('spoofer') || nameLower.includes('спуфер') || nameLower.includes('hwid')) {
      return 'spoofer';
    }
    
    return 'pc';
  };

  const filteredGames = games.filter(game => {
    const gameName = game.title?.toLowerCase() ?? "";
    const gameType = getGameType(game);

    const matchesSearch = gameName.includes((searchTerm || "").toLowerCase());
    const matchesCategory = activeCategory === 'all' || gameType === activeCategory;

    return matchesSearch && matchesCategory;
  });

  const visibleGames = filteredGames.slice(0, visibleCount);
  const hasMore = filteredGames.length > visibleCount;

  const categoryOptions = [
    { id: "all", index: "01", title: "Все игры", subtitle: "Полный каталог" },
    { id: "mobile", index: "02", title: "Мобильные игры", subtitle: "iOS и Android" },
    { id: "spoofer", index: "03", title: "Спуферы", subtitle: "Защита системы" },
    { id: "accounts", index: "04", title: "Аккаунты", subtitle: "Готовый старт" },
  ];

  const sectorPromos: Record<string, {
    index: string;
    system: string;
    status: string;
    title: string;
    description: string;
    steps: [string, string, string];
    action: string;
  }> = {
    all: {
      index: "01",
      system: "GAME INDEX",
      status: "КАТАЛОГ ОТКРЫТ",
      title: "Найди свой следующий апгрейд",
      description: "Сравни актуальные предложения для игры, изучи функции и выбери подходящий вариант.",
      steps: ["Выбери игру", "Сравни варианты", "Изучи продукт"],
      action: "К предложениям",
    },
    mobile: {
      index: "02",
      system: "MOBILE OPS",
      status: "МОБИЛЬНЫЙ СЕКТОР ОТКРЫТ",
      title: "Выбери игру на мобильном",
      description: "Подборка предложений для мобильных игр: сравни варианты и изучи подробности.",
      steps: ["Выбери игру", "Сравни решения", "Открой детали"],
      action: "К мобильным играм",
    },
    spoofer: {
      index: "03",
      system: "SYSTEM TOOLS",
      status: "СОВМЕСТИМОСТЬ ВАЖНА",
      title: "Проверь инструменты для системы",
      description: "Ознакомься с доступными спуферами, сопоставь параметры и открой описание продукта.",
      steps: ["Изучи параметры", "Сверь совместимость", "Открой детали"],
      action: "К спуферам",
    },
    accounts: {
      index: "04",
      system: "ICE VAULT",
      status: "АРСЕНАЛ ОТКРЫТ",
      title: "Открой ледяное хранилище",
      description: "Выбери готовый аккаунт, сравни параметры и получи данные после оформления.",
      steps: ["Исследуй", "Выбери", "Получи доступ"],
      action: "Войти в хранилище",
    },
  };
  const activeSector = sectorPromos[activeCarouselItem] ?? sectorPromos.all;

  const selectCategory = (category: string) => {
    clearSearchCloseTimer();
    setActiveCategory(category);
    setActiveCarouselItem(category);
    setSearchPinned(false);
    setSearchOpen(false);
    const messages: Record<string, string> = {
      all: "Полный список открыт. Выбери кросс-платформенную позицию.",
      mobile: "Мобильный режим активирован.",
      spoofer: "Спуферы в отдельном секторе.",
    };
    setMascotMessage(messages[category]);
  };

  const openCarouselSearch = () => {
    setSearchOpen(true);
    setMascotMessage("Напиши название игры — я быстро найду её в каталоге.");
  };

  const handleSearchMouseEnter = () => {
    clearSearchCloseTimer();
    if (!searchPinned) openCarouselSearch();
  };

  const handleSearchMouseLeave = () => {
    if (searchPinned) return;
    clearSearchCloseTimer();
    searchCloseTimerRef.current = window.setTimeout(() => {
      setSearchOpen(false);
      searchCloseTimerRef.current = null;
    }, 180);
  };

  const categoryIndex = categoryOptions.findIndex((category) => category.id === activeCarouselItem);
  const rotateCategory = (direction: -1 | 1) => {
    const nextIndex = (categoryIndex + direction + categoryOptions.length) % categoryOptions.length;
    const nextItem = categoryOptions[nextIndex];
    if (nextItem.id === "accounts") {
      setActiveCarouselItem(nextItem.id);
      setMascotMessage("Готовые аккаунты — быстрый старт. Нажми на сектор, чтобы выбрать.");
      return;
    }
    selectCategory(nextItem.id);
  };

  const selectCarouselItem = (category: string) => {
    if (category === "accounts") {
      clearSearchCloseTimer();
      setActiveCarouselItem(category);
      setSearchPinned(false);
      setSearchOpen(false);
      setMascotMessage("Готовые аккаунты — быстрый старт. Изучи предложения в ледяном хранилище.");
      return;
    }
    selectCategory(category);
  };

  const handleSectorAction = () => {
    if (activeCarouselItem === "accounts") {
      navigate("/accounts");
      return;
    }

    const target = document.getElementById("gamesGrid") ?? document.getElementById("games-section");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleLoadMore = () => {
    setVisibleCount(prev => prev + 15);
  };

  return (
    <>
    <div className="catalog-page">
      <div className="catalog-snow" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, index) => (
          <i
            key={index}
            style={{
              left: `${index * 5.55 + 2}%`,
              animationDelay: `${index * -0.75}s`,
              animationDuration: `${9 + (index % 5)}s`,
            }}
          />
        ))}
      </div>
      <Seo
        pageKey="catalog"
        title="Каталог читов для игр — описания и цены"
        description="Каталог цифровых предложений ICE CHEATS для популярных игр. Смотрите описание, функции, статусы и цены."
        image={heroImage}
        structuredData={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Каталог цифровых предложений ICE CHEATS",
          url: "https://millex.market/catalog",
          inLanguage: "ru-RU",
          mainEntity: {
            "@type": "ItemList",
            itemListElement: games.map((game, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: game.title,
              url: `https://millex.market/catalog/${encodeURIComponent(game.slug)}`,
            })),
          },
        }}
      />
      <div className="container">
        {demoMode && <DemoModeNotice />}
        <div className="breadcrumbs">
          <span onClick={() => window.location.href = '/'} style={{ cursor: 'pointer' }}>Главная</span>
          <span>/</span>
          <span className="active">Каталог</span>
        </div>

        <div className="catalog-hero">
          <div className="catalog-hero-content">
            <span className="catalog-hero-badge"><i /> ICE CHEATS / GAME INDEX</span>
            <SeoHeading
              pageKey="catalog"
              className="catalog-hero-title"
              fallback="Выбери свою игру"
            />
            <p className="catalog-hero-subtitle">Каталог продуктов · актуальные позиции · быстрый выбор</p>
            <a href="#games-section" className="catalog-hero-button">
              <span>Открыть список</span>
              <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="catalog-crystal-stage" aria-label="Кристалл-наставник ICE CHEATS">
            <div className="catalog-crystal-stage__grid" aria-hidden="true" />
            <div className="catalog-crystal-stage__orbit catalog-crystal-stage__orbit--one" aria-hidden="true" />
            <div className="catalog-crystal-stage__orbit catalog-crystal-stage__orbit--two" aria-hidden="true" />
            <div className="catalog-crystal-speech">
              <span className="catalog-crystal-speech__dot" />
              <p>{mascotMessage}</p>
            </div>
            <div className="catalog-crystal-wrap">
              <IceCrystal className="catalog-crystal" />
              <span className="catalog-crystal-wrap__status">ICE CORE / ONLINE</span>
            </div>
          </div>
          <div className="catalog-hero-overlay"></div>
        </div>

        <div className="search-section" id="games-section">
          <div
            className={`category-carousel ${searchOpen ? "is-search-open" : ""}`}
            aria-label="Категории каталога"
          >
            <button
              type="button"
              className="category-carousel__arrow category-carousel__arrow--left"
              aria-label="Предыдущая категория"
              onClick={() => rotateCategory(-1)}
            >
              ‹
            </button>
            <div
              ref={searchPopoverRef}
              className={`catalog-search-popover ${searchOpen ? "is-open" : ""} ${searchPinned ? "is-pinned" : ""}`}
              onMouseEnter={handleSearchMouseEnter}
              onMouseLeave={handleSearchMouseLeave}
            >
              <button
                type="button"
                className="catalog-search-trigger"
                aria-label={searchOpen ? "Поиск открыт" : "Открыть поиск"}
                aria-expanded={searchOpen}
                onClick={() => {
                  clearSearchCloseTimer();
                  if (searchPinned) {
                    setSearchPinned(false);
                    setSearchOpen(false);
                    return;
                  }
                  setSearchPinned(true);
                  openCarouselSearch();
                  window.setTimeout(() => searchInputRef.current?.focus(), 120);
                }}
              >
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="6" strokeWidth="1.8" />
                  <path d="m16 16 4 4" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
              <div className="catalog-search-flyout">
                <input
                  type="search"
                  className="search-input"
                  placeholder="Найти чит..."
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    setMascotMessage(event.target.value
                      ? `Ищу «${event.target.value}» среди игр...`
                      : "Напиши название игры — я быстро найду её в каталоге.");
                  }}
                  ref={searchInputRef}
                />
                <span className="search-result-count">{filteredGames.length}</span>
              </div>
            </div>
            <div className="category-carousel__track">
              {categoryOptions.map((category) => {
                const categoryItemIndex = categoryOptions.findIndex((item) => item.id === category.id);
                let categoryPosition = "is-back";
                const relativePosition =
                  (categoryItemIndex - categoryIndex + categoryOptions.length) % categoryOptions.length;
                if (relativePosition === 0) {
                  categoryPosition = "is-center";
                } else if (relativePosition === 1) {
                  categoryPosition = "is-right";
                } else if (relativePosition === categoryOptions.length - 1) {
                  categoryPosition = "is-left";
                }
                return (
                  <button
                    type="button"
                    key={category.id}
                    className={`category-btn ${categoryPosition} ${activeCarouselItem === category.id ? "is-active" : ""}`}
                    onClick={() => selectCarouselItem(category.id)}
                    aria-current={activeCarouselItem === category.id ? "true" : undefined}
                  >
                    <span className="category-btn__index">{category.index}</span>
                    <span className="category-btn__copy">
                      <strong>{category.title}</strong>
                      <small>{category.subtitle}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="category-carousel__arrow category-carousel__arrow--right"
              aria-label="Следующая категория"
              onClick={() => rotateCategory(1)}
            >
              ›
            </button>
          </div>
        </div>

        <section className="ice-account-quest" aria-live="polite">
          <div className="ice-account-quest__beacon" aria-hidden="true">
            <span>{activeSector.index}</span>
          </div>
          <div className="ice-account-quest__kicker">
            <span>СЕКТОР {activeSector.index} / {activeSector.system}</span>
            <i>{activeSector.status}</i>
          </div>
          <h2>{activeSector.title}</h2>
          <p>{activeSector.description}</p>
          <div className="ice-account-quest__steps" aria-label="Этапы выбора">
            <span><b>01</b> {activeSector.steps[0]}</span>
            <i aria-hidden="true" />
            <span><b>02</b> {activeSector.steps[1]}</span>
            <i aria-hidden="true" />
            <span><b>03</b> {activeSector.steps[2]}</span>
          </div>
          <button className="ice-account-quest__button" type="button" onClick={handleSectorAction}>
            <span>{activeSector.action}</span>
            <b aria-hidden="true">↗</b>
          </button>
        </section>

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.5)' }}>Загрузка...</div>
        ) : (
          <>
            <div className="games-grid" id="gamesGrid">
              {visibleGames.map((game, index) => {
                const fallbackImage = getGameImage(game.slug, game.title);
                const gameImage = game.image || fallbackImage;
                return (
                  <Link 
                    key={game.id} 
                    to={`/catalog/${game.slug}`} 
                    className="game-card" 
                    style={{ "--game-index": index } as React.CSSProperties}
                    data-game-name={game.title}
                    data-game-type={getGameType(game)}
                    onMouseEnter={() => setMascotMessage(`${game.title}: ${game.product_count || 0} ${cheatCountSuffix(game.product_count || 0)} в наличии.`)}
                    onMouseLeave={() => setMascotMessage("Выбирай игру. Я проведу тебя к нужному продукту.")}
                  >
                  {gameImage && (
                    <img
                      src={gameImage}
                      alt={game.title}
                      className="game-card-image"
                      onError={(event) => {
                        if (!fallbackImage || event.currentTarget.dataset.fallbackApplied) return;
                        event.currentTarget.dataset.fallbackApplied = "true";
                        event.currentTarget.src = fallbackImage;
                      }}
                    />
                  )}
                  <div className="game-card-overlay"></div>
                  <div className="game-card-content">
                    <h3 className="game-card-title">{game.title}</h3>
                    <div className="game-card-info">
                      <div className="game-card-offers">
                        <span className="game-card-offers-count">{game.product_count || 0}</span>
                        <span className="game-card-offers-text">{cheatCountSuffix(game.product_count || 0)}</span>
                      </div>
                      {(game.min_price || 0) > 0 && (() => {
                        const discountPercent = getCheatDiscountPercent(
                          0,
                          game.promo_discount_percent,
                          game.promo_expires_at,
                        );
                        return (
                          <div className="game-card-price">
                            <span className="game-card-price-label">от</span>
                            {discountPercent > 0 && (
                              <del className="game-card-price-old">
                                {formatPrice(game.min_price || 0)}
                              </del>
                            )}
                            <span className="game-card-price-value">
                              {formatPrice(discountPercent
                                ? applyDiscount(game.min_price || 0, discountPercent)
                                : game.min_price || 0)}
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                    <div className="game-card-action">
                      <div className="game-card-line"></div>
                      <span className="game-card-text">Перейти</span>
                    </div>
                  </div>
                  <div className="game-card-border"></div>
                  </Link>
                );
              })}
            </div>

            {visibleGames.length === 0 && (
              <div className="no-results">
                <div className="no-results-icon">
                  <svg width="32" height="32" fill="none" stroke="rgba(255,255,255,0.1)" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                  </svg>
                </div>
                <p className="no-results-title">Игры не найдены</p>
                <p className="no-results-text">Попробуйте изменить запрос</p>
              </div>
            )}

            {hasMore && (
              <div className="load-more-wrapper">
                <button className="load-more-btn" onClick={handleLoadMore}>
                  <span>Смотреть больше</span>
                  <svg className="load-more-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                  </svg>
                </button>
              </div>
            )}
          </>
        )}
      </div>
      <div className="container">
        <SeoTextBlock
          pageKey="catalog"
          collapsible
          summary="Описание каталога"
        />
      </div>
    </div>
    {createPortal(
      <aside
        className={`ice-catalog-assistant ${assistantExpanded ? "is-expanded" : "is-collapsed"}`}
        aria-live="polite"
      >
        <button
          type="button"
          className="ice-catalog-assistant__close"
          aria-label="Свернуть помощника"
          onClick={() => setAssistantExpanded(false)}
        >
          ×
        </button>
        <button
          type="button"
          className="ice-catalog-assistant__crystal"
          aria-label={assistantExpanded ? "Кристалл ICE CORE" : "Открыть помощь ICE CORE"}
          aria-expanded={assistantExpanded}
          onClick={() => setAssistantExpanded(true)}
        >
          <IceCrystal />
        </button>
        {assistantExpanded && (
          <div className="ice-catalog-assistant__dialog">
            <span>ICE CORE // 01</span>
            <p>Не знаешь, что выбрать? Напиши нам — подскажем и поможем с оплатой.</p>
            <a
              className="ice-catalog-assistant__support"
              href="https://t.me/icecheats"
              target="_blank"
              rel="noopener noreferrer"
            >
              Поддержка в Telegram <span aria-hidden="true">↗</span>
            </a>
          </div>
        )}
      </aside>,
      document.body,
    )}
    </>
  );
}
