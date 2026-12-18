import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { useModalStore } from "../hooks/useModal";
import PurchaseModalContent from "../components/PurchaseModalContent";
import Seo from "../components/Seo";
import { SeoTextBlock } from "../components/SeoPageContent";
import { getMockItemSales } from "../utils/itemSalesMock";
import { applyDiscount } from "../utils/cheatPromotion";
import { isBackendUnavailable } from "../utils/backendAvailability";
import { getDemoAccounts } from "../utils/demoCatalog";
import DemoModeNotice from "../components/DemoModeNotice";

type Account = {
  id: number;
  title: string;
  price: number;
  promo_discount_percent: number;
  promo_expires_at: string;
  stock: number;
  in_stock: boolean;
  type: string;
  game_key: string;
  game_name: string;
  isDemo?: boolean;
};

type Game = {
  key: string;
  label: string;
};

export default function AccountsPage() {
  const [searchParams] = useSearchParams();
  const { openModal } = useModalStore();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || "");
  const [gameFilter, setGameFilter] = useState(searchParams.get("game") || "");
  const [sortBy, setSortBy] = useState("default");

  useEffect(() => {
    let cancelled = false;
    const loadAccounts = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const response = await api.get<Account[]>("/accounts");
        if (!cancelled) setAccounts(response.data);
      } catch (error) {
        if (!cancelled) {
          if (isBackendUnavailable(error)) {
            console.warn("Accounts backend unavailable; displaying demo accounts.");
            setAccounts(getDemoAccounts());
            setDemoMode(true);
          } else {
            const detail = (
              typeof error === "object"
              && error !== null
              && "response" in error
              && typeof (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail === "string"
            )
              ? (error as { response: { data: { detail: string } } }).response.data.detail
              : "Не удалось загрузить аккаунты. Попробуйте обновить страницу.";
            setLoadError(detail);
            console.error("Failed to load accounts:", error);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadAccounts();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setGameFilter(searchParams.get("game") || "");
    setSearchTerm(searchParams.get("search") || "");
  }, [searchParams]);

  const availableGames = useMemo(() => {
    const games = new Map<string, Game>();
    for (const account of accounts) {
      if (account.game_key && account.game_name) {
        games.set(account.game_key, {
          key: account.game_key,
          label: account.game_name.toUpperCase(),
        });
      }
    }
    return [...games.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [accounts]);

  const formatPrice = (price: number): string => {
    return `${price.toLocaleString("ru-RU")} ₽`;
  };

  const filteredAccounts = accounts.filter(acc => {
    const matchesSearch = acc.title?.toLowerCase().includes((searchTerm || "").toLowerCase()) ?? false;
    return matchesSearch && (!gameFilter || acc.game_key === gameFilter);
  });

  const sortedAccounts = [...filteredAccounts].sort((a, b) => {
    if (sortBy === "price_asc") return a.price - b.price;
    if (sortBy === "price_desc") return b.price - a.price;
    if (sortBy === "stock") return (b.in_stock ? 1 : 0) - (a.in_stock ? 1 : 0);
    return 0;
  });

  const handleBuy = (account: Account) => {
    if (account.isDemo) return;

    openModal(
      <PurchaseModalContent
        item={{ name: account.title, alias: account.type }}
        tariff={{
          id: account.id,
          title: "Аккаунт",
          duration_days: null,
          price: account.price,
          old_price: null,
          promo_discount_percent: account.promo_discount_percent,
          promo_expires_at: account.promo_expires_at,
        }}
        accountId={account.id}
      />,
      "Покупка аккаунта"
    );
  };

  return (
    <main className="acc-catalog">
      <Seo
        pageKey="accounts"
        title="Магазин игровых аккаунтов"
        description="Каталог игровых аккаунтов ICE CHEATS: выбирайте предложение, сравнивайте наличие и проверяйте цену."
        structuredData={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Магазин игровых аккаунтов ICE CHEATS",
          url: "https://millex.market/accounts",
          inLanguage: "ru-RU",
        }}
      />
      <div className="acc-container">
        <div className="acc-hero">
          <div className="acc-hero-beacon" aria-hidden="true"><span>04</span></div>
          <p className="acc-kicker">
            <span>СЕКТОР 04 / ICE VAULT</span>
            <i>АРСЕНАЛ ОТКРЫТ</i>
          </p>
          <h1 className="acc-title">Открой ледяное хранилище</h1>
          <p className="acc-subtitle">Выбери готовый аккаунт, сравни параметры и получи данные после оформления.</p>
          <div className="acc-hero-steps" aria-label="Этапы выбора аккаунта">
            <span><b>01</b> Исследуй</span>
            <i aria-hidden="true" />
            <span><b>02</b> Выбери</span>
            <i aria-hidden="true" />
            <span><b>03</b> Получи доступ</span>
          </div>
          <a className="acc-hero-button" href="#accounts-list">
            Войти в хранилище <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>

      <div className="acc-container acc-layout" id="accounts-list">
        <aside className="acc-sidebar">
          <div className="acc-filter-block">
            <label className="acc-filter-label">Игра</label>
            <select 
              className="acc-select" 
              value={gameFilter}
              onChange={(e) => setGameFilter(e.target.value)}
            >
              <option value="">Все игры</option>
              {availableGames.map(game => (
                <option key={game.key} value={game.key}>{game.label}</option>
              ))}
            </select>
          </div>
          <div className="acc-filter-block">
            <label className="acc-filter-label">Сортировка</label>
            <select 
              className="acc-select" 
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="default">По умолчанию</option>
              <option value="price_asc">Цена: по возрастанию</option>
              <option value="price_desc">Цена: по убыванию</option>
              <option value="stock">Сначала в наличии</option>
            </select>
          </div>
          <div className="acc-filter-block">
            <label className="acc-filter-label">Быстрый выбор</label>
            <div className="acc-chips">
              <a href="/accounts" className={`acc-chip ${gameFilter === "" ? "is-active" : ""}`}>Все</a>
              {availableGames.map(game => (
                <a 
                  key={game.key} 
                  href={`/accounts?game=${game.key}`} 
                  className={`acc-chip ${gameFilter === game.key ? "is-active" : ""}`}
                >
                  {game.label}
                </a>
              ))}
            </div>
          </div>
        </aside>

        <div className="acc-main">
          <div className="acc-search-wrap">
            <svg className="acc-search-icon" width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
            <input 
              type="text" 
              className="acc-search-input" 
              placeholder="Поиск по названию аккаунта…" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {demoMode && <DemoModeNotice />}

          {loading ? (
            <div className="acc-empty">
              <p>Загрузка...</p>
            </div>
          ) : loadError ? (
            <div className="acc-empty">
              <p>{loadError}</p>
              <button className="acc-btn acc-btn-buy" type="button" onClick={() => window.location.reload()}>
                Обновить
              </button>
            </div>
          ) : sortedAccounts.length === 0 ? (
            <div className="acc-empty">
              <svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"/>
              </svg>
              <p>Нет доступных товаров</p>
            </div>
          ) : (
            <div className="acc-grid">
              {sortedAccounts.map(account => (
                <div key={account.id} className="acc-card">
                  <div className="acc-card-head">
                    <span className="acc-card-icon">
                      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016zM12 9v2m0 4h.01"/>
                      </svg>
                    </span>
                    {account.game_name && (
                      <span className="acc-game-tag">{account.game_name}</span>
                    )}
                    {!account.isDemo && <span className="acc-nfa-tag">NFA</span>}
                    {account.isDemo
                      ? <span className="acc-badge">Демо</span>
                      : !account.in_stock && <span className="acc-badge acc-badge-out">Нет в наличии</span>}
                  </div>
                  <div className="acc-card-body">
                    <h3 className="acc-card-title">{account.title}</h3>
                    <div className="acc-card-meta">
                      {account.isDemo ? (
                        <span className="acc-stock acc-stock-out">Демонстрационные данные</span>
                      ) : account.in_stock ? (
                        <span className="acc-stock acc-stock-in">
                           В наличии: {account.stock}
                        </span>
                      ) : (
                        <span className="acc-stock acc-stock-out">
                           Нет в наличии
                        </span>
                      )}
                      <span className="acc-sales">
                        {account.isDemo
                          ? "Пример карточки"
                          : `${getMockItemSales(`account-${account.id}`, 0).purchase_count} покупок`}
                      </span>
                    </div>
                    <div className="acc-card-footer">
                      <span className="acc-price">
                        {account.isDemo
                          ? "—"
                          : account.promo_discount_percent > 0 &&
                          Date.now() < new Date(account.promo_expires_at).getTime() ? (
                          <>
                            <span className="price-old">{formatPrice(account.price)}</span>{" "}
                            {formatPrice(applyDiscount(account.price, account.promo_discount_percent))}
                          </>
                        ) : (
                          formatPrice(account.price)
                        )}
                      </span>
                      {account.isDemo ? (
                        <button className="acc-btn acc-btn-disabled" type="button" disabled>
                          Демо
                        </button>
                      ) : account.in_stock ? (
                        <button
                          className="acc-btn acc-btn-buy"
                          type="button"
                          onClick={() => handleBuy(account)}
                        >
                          Купить
                        </button>
                      ) : (
                        <button className="acc-btn acc-btn-disabled" disabled>Недоступно</button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="acc-content-section">
        <div className="acc-container">
          <section className="acc-info">
            <h2 className="acc-info-title">Об аккаунтах</h2>
            <div className="acc-info-content">
              <p><strong>NFA (No Full Access)</strong> — аккаунт с логином и паролем для входа в игру, но без доступа к смене пароля и привязке своей почты. Такие аккаунты дешевле и идеально подходят для теста читов и игры на втором профиле, чтобы не рисковать основным.</p>
              <p><strong>Как проходит покупка.</strong> Пополняете баланс, выбираете нужный аккаунт и покупаете в один клик — данные для входа выдаются <strong>автоматически и моментально</strong> прямо на сайте после списания с баланса. Никаких ожиданий и ручной выдачи.</p>
              <p><strong>Безопасность.</strong> Все аккаунты — актуальные и в наличии. Если данные не подошли или аккаунт не входит — напишите в поддержку, разберём каждый случай индивидуально.</p>
            </div>
          </section>

          <section className="acc-faq">
            <h2 className="acc-info-title">Частые вопросы</h2>
            <div className="acc-faq-list">
              <div className="acc-faq-item">
                <h4 className="acc-faq-q">Что такое NFA-аккаунт?</h4>
                <p className="acc-faq-a">NFA — аккаунт с ограниченными правами: есть вход в игру, но нельзя сменить пароль или привязать свою почту. Дешевле полного доступа и отлично подходит для теста читов и второго профиля.</p>
              </div>
              <div className="acc-faq-item">
                <h4 className="acc-faq-q">Как быстро приходят данные?</h4>
                <p className="acc-faq-a">Мгновенно. После оплаты с баланса данные для входа выдаются автоматически прямо на странице заказа — ждать письма не нужно.</p>
              </div>
              <div className="acc-faq-item">
                <h4 className="acc-faq-q">Как оплатить?</h4>
                <p className="acc-faq-a">Покупка идёт с внутреннего баланса. Пополните баланс удобным способом на странице пополнения, затем купите аккаунт в один клик.</p>
              </div>
              <div className="acc-faq-item">
                <h4 className="acc-faq-q">Что если аккаунт не подошёл?</h4>
                <p className="acc-faq-a">Напишите в поддержку с номером заказа. При подтверждённой проблеме выдадим замену или вернём средства на баланс.</p>
              </div>
            </div>
          </section>
        </div>
      </div>
      <div className="acc-container">
        <SeoTextBlock pageKey="accounts" />
      </div>
    </main>
  );
}
