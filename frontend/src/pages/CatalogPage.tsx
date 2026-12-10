import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import heroImage from "../static/img/hero.png";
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
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [visibleCount, setVisibleCount] = useState(15);
  
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  const handleLoadMore = () => {
    setVisibleCount(prev => prev + 15);
  };

  return (
    <div className="catalog-page">
      <Seo
        pageKey="catalog"
        title="Каталог читов для игр — описания и цены"
        description="Каталог цифровых предложений MAGICCHEAT для популярных игр. Смотрите описание, функции, статусы и цены."
        image={heroImage}
        structuredData={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Каталог цифровых предложений MAGICCHEAT",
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
          <div className="catalog-hero__runes" aria-hidden="true">
            <span>ᚠ</span><span>ᚨ</span><span>ᛗ</span><span>ᛃ</span><span>ᚲ</span><span>ᛉ</span>
          </div>
          <div className="catalog-hero-content">
            <span className="catalog-hero-badge">Digital catalogue</span>
            <SeoHeading
              pageKey="catalog"
              className="catalog-hero-title"
              fallback="Коллекции доступа"
            />
            <p className="catalog-hero-subtitle">Отобранные предложения и актуальные позиции</p>
            <a href="#games-section" className="catalog-hero-button">Смотреть каталог</a>
          </div>
          <div className="catalog-hero-image">
            <img src={heroImage} alt="MAGICCHEAT Digital Catalogue" />
          </div>
          <div className="catalog-hero-bg-text">Каталог</div>
          <div className="catalog-hero-overlay"></div>
        </div>

        <div className="search-section" id="games-section">
          <div className="search-wrapper">
            <svg className="search-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
            </svg>
            <input 
              type="text" 
              className="search-input" 
              placeholder="Поиск игр и предложений" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              ref={searchInputRef}
            />
          </div>

          <div className="category-buttons">
            <button 
              className={`category-btn ${activeCategory === 'all' ? 'active' : ''}`}
              onClick={() => setActiveCategory('all')}
            >
              Все игры
            </button>
            <button 
              className={`category-btn ${activeCategory === 'mobile' ? 'active' : ''}`}
              onClick={() => setActiveCategory('mobile')}
            >
              Мобильные игры
            </button>
            <button 
              className={`category-btn ${activeCategory === 'spoofer' ? 'active' : ''}`}
              onClick={() => setActiveCategory('spoofer')}
            >
              Спуферы
            </button>
          </div>
        </div>

        <div className="accounts-cta">
          <div className="accounts-cta__intro">
            <span className="accounts-cta__icon">
              <svg width="22" height="22" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
              </svg>
            </span>
            <div className="accounts-cta__copy">
              <div>
                <span>Готовые аккаунты</span>
                <small>PRIVATE</small>
              </div>
              <p>Отобранные аккаунты с моментальной выдачей</p>
            </div>
          </div>
          <div className="accounts-cta__links">
            <a href="/accounts?game=battlefield-6">BATTLEFIELD 6</a>
            <a href="/accounts?game=dayz">DAYZ</a>
            <a href="/accounts?game=rust">RUST</a>
            <a href="/accounts" className="accounts-cta__all">Все аккаунты →</a>
          </div>
        </div>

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
  );
}
