import React, { useEffect, useRef, useState, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import heroImg from "../static/img/hero.png";
import cs2Image from "../static/img/games/cs2.jpg";
import rustImage from "../static/img/games/rust.jpg";
import gta5Image from "../static/img/games/gta5rp.jpg";
import fortniteImage from "../static/img/games/fortnite.jpg";
import apexImage from "../static/img/games/apex.jpg";
import valorantImage from "../static/img/games/valorant.jpg";
import FaqSection from "../components/faqsection/FaqSection";
import Seo from "../components/Seo";
import { SeoHeading, SeoTextBlock } from "../components/SeoPageContent";
import { applyDiscount, getCheatDiscountPercent, type CheatPromotion } from "../utils/cheatPromotion";
import { getCheatPromotion, getHomeItems, type FeaturedCheat } from "../api/catalog";
import { isBackendUnavailable } from "../utils/backendAvailability";
import { getDemoFeaturedCheats } from "../utils/demoCatalog";
import DemoModeNotice from "../components/DemoModeNotice";

interface GameCard {
  href: string;
  title: string;
  image: string;
  count: number;
  minPrice: number;
}

export default function HomePage() {
  const [featuredCheats, setFeaturedCheats] = useState<FeaturedCheat[]>([]);
  const [demoMode, setDemoMode] = useState(false);
  const [promotion, setPromotion] = useState<CheatPromotion | null>(null);
  const [activeGameSlide, setActiveGameSlide] = useState(0);
  const gameCarouselRef = useRef<HTMLDivElement>(null);

  const scrollGameCarousel = (direction: -1 | 1) => {
    const carousel = gameCarouselRef.current;
    const firstCard = carousel?.querySelector<HTMLElement>(".maison-index__row");
    if (!carousel || !firstCard) return;

    const gap = Number.parseFloat(window.getComputedStyle(carousel).columnGap) || 0;
    const distance = firstCard.getBoundingClientRect().width + gap;
    const atStart = carousel.scrollLeft <= 2;
    const atEnd = carousel.scrollLeft + carousel.clientWidth >= carousel.scrollWidth - 2;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";

    if (direction > 0 && atEnd) {
      carousel.scrollTo({ left: 0, behavior });
    } else if (direction < 0 && atStart) {
      carousel.scrollTo({ left: carousel.scrollWidth, behavior });
    } else {
      carousel.scrollBy({ left: direction * distance, behavior });
    }
  };

  const handleGameCarouselScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const carousel = event.currentTarget;
    const maxScroll = carousel.scrollWidth - carousel.clientWidth;
    const progress = maxScroll > 0 ? carousel.scrollLeft / maxScroll : 0;
    const nextSlide = Math.round(progress * 5);
    setActiveGameSlide((current) => current === nextSlide ? current : nextSlide);
  };

  const handleObjectPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;

    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const horizontalPosition = (event.clientX - bounds.left) / bounds.width;
    const verticalPosition = (event.clientY - bounds.top) / bounds.height;
    event.currentTarget.style.setProperty(
      "--object-tilt-x",
      `${(0.5 - verticalPosition) * 12}deg`,
    );
    event.currentTarget.style.setProperty(
      "--object-tilt-y",
      `${(horizontalPosition - 0.5) * 18}deg`,
    );
  };

  const resetObjectTilt = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.setProperty("--object-tilt-x", "0deg");
    event.currentTarget.style.setProperty("--object-tilt-y", "0deg");
  };

  const handleGamePointerMove = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType === "touch") return;

    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const horizontalPosition = (event.clientX - bounds.left) / bounds.width;
    const verticalPosition = (event.clientY - bounds.top) / bounds.height;
    event.currentTarget.style.setProperty(
      "--game-tilt-x",
      `${(0.5 - verticalPosition) * 9}deg`,
    );
    event.currentTarget.style.setProperty(
      "--game-tilt-y",
      `${(horizontalPosition - 0.5) * 12}deg`,
    );
  };

  const resetGameTilt = (event: PointerEvent<HTMLAnchorElement>) => {
    event.currentTarget.style.setProperty("--game-tilt-x", "0deg");
    event.currentTarget.style.setProperty("--game-tilt-y", "0deg");
  };

  useEffect(() => {
    getHomeItems()
      .then(setFeaturedCheats)
      .catch((error) => {
        if (isBackendUnavailable(error)) {
          console.warn("Catalog backend unavailable; displaying demo featured item.");
          setFeaturedCheats(getDemoFeaturedCheats());
          setDemoMode(true);
        } else {
          console.error("Failed to load homepage featured cheats:", error);
        }
      });

    getCheatPromotion()
      .then((result) => {
        setPromotion(result);
      })
      .catch((error) => {
        console.error("Failed to load homepage promotion:", error);
      });
  }, []);

  const promotionDiscountPercent = promotion?.active &&
    Date.now() < new Date(promotion.ends_at).getTime()
    ? promotion.discount_percent
    : 0;

  const popularGames: GameCard[] = [
    {
      href: "/catalog/cs2",
      title: "CS2",
      image: cs2Image,
      count: 15,
      minPrice: 500,
    },
    {
      href: "/catalog/rust",
      title: "RUST",
      image: rustImage,
      count: 12,
      minPrice: 800,
    },
    {
      href: "/catalog/gta5",
      title: "GTA 5 RP",
      image: gta5Image,
      count: 8,
      minPrice: 1200,
    },
    {
      href: "/catalog/fortnite",
      title: "Fortnite",
      image: fortniteImage,
      count: 20,
      minPrice: 300,
    },
    {
      href: "/catalog/apex",
      title: "Apex Legends",
      image: apexImage,
      count: 10,
      minPrice: 600,
    },
    {
      href: "/catalog/valorant",
      title: "Valorant",
      image: valorantImage,
      count: 18,
      minPrice: 450,
    },
  ];
  const displayedPopularGames = demoMode
    ? popularGames.map((game) => ({ ...game, count: 1, minPrice: 990 }))
    : popularGames;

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

  return (
    <div className="newhome-root">
      <Seo
        pageKey="home"
        title="Читы для CS2, Rust и популярных игр"
        description="Каталог ICE CHEATS: читы для CS2, Rust, Valorant и других популярных игр. Сравните предложения, проверьте описание, совместимость и актуальные условия до покупки."
        image={cs2Image}
        structuredData={[
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "ICE CHEATS",
            url: "https://millex.market/",
            logo: "https://millex.market/favicon.png",
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "ICE CHEATS",
            url: "https://millex.market/",
            inLanguage: "ru-RU",
          },
        ]}
      />
      <section className="maison-home" aria-label="ICE CHEATS">
        {demoMode && <DemoModeNotice />}
        <div className="maison-hero">
          <div className="maison-hero__copy">
            <p className="maison-kicker">
              <span>ICE CHEATS</span>
              <span>Game catalog / 2026</span>
            </p>
            <SeoHeading
              pageKey="home"
              className="maison-hero__title"
              fallback="Читы для популярных игр"
            />
            <p className="maison-hero__lede">
              Сравните предложения для CS2, Rust, Valorant и других игр.
              Изучите описание, совместимость и условия до покупки.
            </p>
            <div className="maison-hero__actions">
              <Link to="/catalog" className="maison-button maison-button--light">
                Выбрать игру
                <span aria-hidden="true">↗</span>
              </Link>
              <a href="#how-it-works" className="maison-link">
                Как оформить заказ
              </a>
            </div>
          </div>

          <div
            className="maison-object"
            onPointerMove={handleObjectPointerMove}
            onPointerLeave={resetObjectTilt}
            aria-label="Витрина ICE CHEATS"
          >
            <div className="maison-object__readout" aria-hidden="true">
              <span><i /> GAME SELECT / 001</span>
              <small>ICE CHEATS · DIGITAL CATALOG</small>
            </div>
            <div className="maison-object__assembly">
              <Link
                to="/catalog"
                className="maison-object__frame"
                aria-label="Открыть каталог ICE CHEATS"
              >
                <span className="maison-object__ice-field" aria-hidden="true">
                  <span className="maison-object__ice-ring" />
                  <span className="maison-object__ice-crystal">
                    <i className="maison-object__ice-facet maison-object__ice-facet--left" />
                    <i className="maison-object__ice-facet maison-object__ice-facet--right" />
                    <i className="maison-object__ice-facet maison-object__ice-facet--base" />
                  </span>
                  <span className="maison-object__ice-spark maison-object__ice-spark--one" />
                  <span className="maison-object__ice-spark maison-object__ice-spark--two" />
                  <span className="maison-object__ice-spark maison-object__ice-spark--three" />
                </span>
                <span className="maison-object__art-label" aria-hidden="true">
                  <span>ICE</span>
                  <span>CHEATS</span>
                </span>
                <span className="maison-object__art-caption">
                  <span>PRIVATE GAME TOOLS</span>
                  <span>VIEW CATALOG <b aria-hidden="true">↗</b></span>
                </span>
              </Link>
            </div>
            <div className="maison-object__caption">
              <span>ICE MONOLITH / 001</span>
              <span>ICE CHEATS / SIGNATURE</span>
            </div>
          </div>

          <div className="maison-hero__index" aria-label="Что можно проверить до заказа">
            <div><strong>CS2 · RUST · VALORANT</strong><span>Игры в каталоге</span></div>
            <div><strong>Статус и условия</strong><span>В карточке предложения</span></div>
            <div><strong>Поддержка</strong><span>Помощь с выбором и заказом</span></div>
          </div>
        </div>

        <section className="maison-index">
          <header className="maison-section-heading">
            <div>
              <p>Каталог / 01</p>
              <h2>Выберите игру</h2>
            </div>
          </header>

          <div
            className="maison-index__list maison-index__carousel"
            ref={gameCarouselRef}
            role="region"
            aria-label="Популярные игры"
            aria-roledescription="карусель"
            tabIndex={0}
            onScroll={handleGameCarouselScroll}
          >
            {displayedPopularGames.slice(0, 6).map((game, index) => (
              <Link
                key={game.href}
                to={game.href}
                className="maison-index__row"
                onPointerMove={handleGamePointerMove}
                onPointerLeave={resetGameTilt}
              >
                <span className="maison-index__number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="maison-index__portrait">
                  <img src={game.image} alt="" loading="lazy" decoding="async" />
                </div>
                <h3>{game.title}</h3>
                <p>{game.count} {cheatCountSuffix(game.count)}</p>
                <p className="maison-index__price">
                  от {formatPrice(promotionDiscountPercent
                    ? applyDiscount(game.minPrice, promotionDiscountPercent)
                    : game.minPrice)} ₽
                </p>
                <span className="maison-index__arrow" aria-hidden="true">↗</span>
                <i className="maison-card-spell" aria-hidden="true" />
              </Link>
            ))}
          </div>
          <div className="maison-index__carousel-footer">
            <Link to="/catalog" className="maison-index__carousel-catalog">
              Весь каталог <span aria-hidden="true">↗</span>
            </Link>
            <div className="maison-index__carousel-controls" aria-label="Переключение игр">
              <button
                type="button"
                aria-label="Предыдущие игры"
                onClick={() => scrollGameCarousel(-1)}
              >
                <span aria-hidden="true">←</span>
              </button>
              <div className="maison-index__carousel-pagination" aria-hidden="true">
                {displayedPopularGames.slice(0, 6).map((game, index) => (
                  <i
                    className={index === activeGameSlide ? "is-active" : ""}
                    key={game.href}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="Следующие игры"
                onClick={() => scrollGameCarousel(1)}
              >
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </section>

        <section className="maison-process" id="how-it-works" aria-label="Как оформить заказ в ICE CHEATS">
          <header className="maison-section-heading">
            <div>
              <p>Порядок покупки / 04</p>
              <h2>Как выбрать предложение</h2>
            </div>
          </header>
          <div className="maison-process__grid">
            <article className="maison-process__card">
              <span>01</span>
              <div>
                <h3>Выберите игру</h3>
                <p>Откройте каталог и найдите нужную игру или платформу.</p>
              </div>
              <i className="maison-card-spell" aria-hidden="true" />
            </article>
            <article className="maison-process__card">
              <span>02</span>
              <div>
                <h3>Сверьте детали</h3>
                <p>Изучите описание, совместимость, статус и условия товара.</p>
              </div>
              <i className="maison-card-spell" aria-hidden="true" />
            </article>
            <article className="maison-process__card">
              <span>03</span>
              <div>
                <h3>Оформите заказ</h3>
                <p>Следуйте шагам на странице товара и сохраните детали заказа.</p>
              </div>
              <i className="maison-card-spell" aria-hidden="true" />
            </article>
          </div>
        </section>

        {featuredCheats.length > 0 && (
          <section className="maison-selection">
            <header className="maison-section-heading">
              <div>
                <p>Предложения / 02</p>
                <h2>Рекомендуемый выбор</h2>
              </div>
              <span className="maison-selection__season">Из каталога ICE CHEATS</span>
            </header>

            <div className="maison-selection__grid">
              {featuredCheats.slice(0, 4).map((cheat, index) => {
                const discountPercent = getCheatDiscountPercent(
                  0,
                  cheat.promo_discount_percent,
                  cheat.promo_expires_at,
                );
                const currentPrice = discountPercent
                  ? applyDiscount(cheat.price ?? 0, discountPercent)
                  : cheat.price;
                return (
                  <Link
                    key={cheat.id}
                    to={`/item/${cheat.alias}`}
                    className={`maison-product maison-product--${index + 1}`}
                  >
                    <div className="maison-product__visual">
                      <img src={cheat.image || heroImg} alt="" loading="lazy" decoding="async" />
                      <span>{String(index + 1).padStart(2, "0")}</span>
                    </div>
                    <div className="maison-product__meta">
                      <p>{cheat.game_title || "Private edition"}</p>
                      <h3>{cheat.name}</h3>
                      <div>
                        <strong>{formatPrice(currentPrice ?? 0)} ₽</strong>
                        {discountPercent > 0 && <del>{formatPrice(cheat.price ?? 0)} ₽</del>}
                      </div>
                    </div>
                    <i className="maison-card-spell" aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <section className="maison-membership">
          <div className="maison-membership__copy">
            <p>Программа лояльности / 05</p>
            <h2>Скидка зависит от покупок.</h2>
            <p>
              Каждый оплаченный заказ увеличивает персональную скидку.
              Максимальная скидка применяется автоматически при оформлении.
            </p>
            <Link to="/loyalty" className="maison-button maison-button--dark">
              Подробнее о скидках <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="maison-membership__card" aria-label="Карточка программы лояльности ICE CHEATS">
            <div className="maison-membership__card-head">
            <span>ICE CHEATS</span>
              <span>LOYALTY / 01</span>
            </div>
          <div className="maison-membership__seal">ICE</div>
            <div className="maison-membership__card-foot">
              <span>MEMBER</span>
            <span>ICE CHEATS</span>
            </div>
          </div>
        </section>

        <section className="maison-service">
          <header className="maison-section-heading">
            <div>
              <p>Перед покупкой / 03</p>
              <h2>Сначала — вся важная информация</h2>
            </div>
          </header>
          <div className="maison-service__grid">
            <article>
              <span>01</span>
              <h3>Статус позиции</h3>
              <p>Смотрите статус, описание и условия, указанные в карточке товара.</p>
              <i className="maison-card-spell" aria-hidden="true" />
            </article>
            <article>
              <span>02</span>
              <h3>Описание и совместимость</h3>
              <p>Сверьте требования и условия до оформления заказа.</p>
              <i className="maison-card-spell" aria-hidden="true" />
            </article>
            <article>
              <span>03</span>
              <h3>Поддержка</h3>
              <p>Если условия или оформление непонятны, обратитесь в поддержку.</p>
              <i className="maison-card-spell" aria-hidden="true" />
            </article>
          </div>
        </section>

        <FaqSection />

        <section className="maison-seo" aria-labelledby="ice-cheats-seo-title">
          <p>ICE CHEATS / GAME CATALOG</p>
          <h2 id="ice-cheats-seo-title">Читы для CS2, Rust, Valorant и других игр</h2>
          <p>
            В каталоге ICE CHEATS собраны предложения для популярных онлайн-игр.
            Выберите игру, сравните доступные варианты и перед заказом изучите описание,
            совместимость и актуальные условия на странице товара.
          </p>
          <nav aria-label="Каталог по популярным играм">
            {displayedPopularGames.slice(0, 6).map((game) => (
              <Link key={game.href} to={game.href}>{game.title}</Link>
            ))}
            <Link to="/catalog">Все игры</Link>
          </nav>
          <SeoTextBlock pageKey="home" />
        </section>
      </section>
    </div>
  );
}
