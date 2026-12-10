import { useEffect, useMemo, useState } from "react";
import BlogCard from "../components/blog/BlogCard";
import Seo from "../components/Seo";
import { SeoHeading, SeoTextBlock } from "../components/SeoPageContent";
import { getBlogArticles, getBlogCategories } from "../api/blog";
import type { BlogArticleListItem, BlogCategory } from "../types/blog";
import "../static/styles/pages/blog-editorial.css";

export default function BlogPage() {
  const [articles, setArticles] = useState<BlogArticleListItem[]>([]);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);

        const [articlesData, categoriesData] = await Promise.all([
          getBlogArticles(),
          getBlogCategories().catch(() => []),
        ]);

        if (cancelled) return;

        setArticles(articlesData);
        setCategories(categoriesData);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Ошибка загрузки блога");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const allCategories = useMemo(() => {
    if (categories.length > 0) {
      return [{ id: 0, alias: "all", name: "Все материалы" }, ...categories];
    }

    const unique = new Map<string, BlogCategory>();
    for (const article of articles) {
      if (!unique.has(article.category_alias)) {
        unique.set(article.category_alias, {
          id: article.category_id,
          alias: article.category_alias,
          name: article.category_name,
        });
      }
    }

    return [{ id: 0, alias: "all", name: "Все материалы" }, ...Array.from(unique.values())];
  }, [articles, categories]);

  const filteredArticles = useMemo(() => {
    const query = search.trim().toLowerCase();

    return articles.filter((article) => {
      const matchesCategory =
        activeCategory === "all" || article.category_alias === activeCategory;

      const matchesSearch =
        !query ||
        article.name.toLowerCase().includes(query) ||
        article.excerpt.toLowerCase().includes(query) ||
        article.category_name.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [articles, activeCategory, search]);

  return (
    <div className="blog-page-shell editorial-blog">
      <Seo
        pageKey="blog"
        title="Блог MAGICCHEAT — инструкции и материалы"
        description="Практические инструкции, разборы функций и новости каталога MAGICCHEAT."
        structuredData={{
          "@context": "https://schema.org",
          "@type": "Blog",
          name: "Блог MAGICCHEAT",
          url: "https://millex.market/blog",
          inLanguage: "ru-RU",
          blogPost: articles.map((article) => ({
            "@type": "BlogPosting",
            headline: article.name,
            url: `https://millex.market/blog/${encodeURIComponent(article.alias)}`,
            datePublished: article.published_at ?? article.created_at,
          })),
        }}
      />
      <style>{`
        .blog-page-shell {
          min-height: 100vh;
          background:
            radial-gradient(circle at top left, rgba(212, 154, 123, 0.055), transparent 24%),
            linear-gradient(180deg, rgba(13, 13, 12, 0.98), rgba(9, 9, 9, 1));
          color: var(--text-primary, #e7e7e7);
          padding: 32px 0 80px;
        }

        .blog-shell {
          max-width: 1280px;
          margin: 0 auto;
          padding: 0 20px;
        }

        .blog-hero {
          position: relative;
          display: grid;
          grid-template-columns: 1.3fr 0.7fr;
          gap: 24px;
          padding: 30px 32px;
          border: 1px solid rgba(231, 226, 216, 0.11);
          border-radius: 0;
          background: linear-gradient(135deg, rgba(19, 19, 17, 0.96), rgba(13, 13, 12, 0.92));
          box-shadow: 0 18px 42px rgba(0, 0, 0, 0.35);
          overflow: hidden;
        }

        .blog-hero::before {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(120deg, rgba(212, 154, 123, 0.055), transparent 45%, rgba(212, 154, 123, 0.025));
          pointer-events: none;
        }

        .blog-hero__content {
          position: relative;
          z-index: 1;
        }

        .blog-hero__badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--accent-green, #d49a7b);
          opacity: 0.9;
          margin-bottom: 22px;
        }

        .blog-hero__badge::before {
          content: "";
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: var(--accent-green, #d49a7b);
          box-shadow: 0 0 18px rgba(212, 154, 123, 0.28);
        }

        .blog-hero__title {
          margin: 0;
          font-size: clamp(2.5rem, 5vw, 5rem);
          line-height: 0.95;
          letter-spacing: -0.06em;
          font-weight: 800;
          color: #f3f5f4;
        }

        .blog-hero__text {
          margin-top: 18px;
          max-width: 760px;
          color: rgba(226, 232, 229, 0.74);
          font-size: 1.05rem;
          line-height: 1.7;
        }

        .blog-hero__stats {
          display: flex;
          flex-wrap: wrap;
          gap: 18px;
          margin-top: 26px;
        }

        .blog-hero__stat {
          min-width: 120px;
          padding: 14px 16px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 14px;
          background: rgba(7, 10, 9, 0.45);
        }

        .blog-hero__stat strong {
          display: block;
          font-size: 1.7rem;
          line-height: 1;
          color: var(--accent-green, #d49a7b);
          margin-bottom: 6px;
          font-weight: 700;
        }

        .blog-hero__stat span {
          font-size: 0.8rem;
          color: rgba(224, 232, 229, 0.72);
          text-transform: uppercase;
          letter-spacing: 0.12em;
        }

        .blog-hero__side {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: end;
          justify-content: center;
        }

        .blog-hero__panel {
          width: 100%;
          min-height: 170px;
          border: 1px solid rgba(212, 154, 123, 0.16);
          border-radius: 0;
          background: rgba(7, 10, 9, 0.72);
          padding: 20px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }

        .blog-hero__panel-label {
          color: rgba(220, 229, 225, 0.6);
          font-size: 0.72rem;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }

        .blog-hero__panel-value {
          font-size: clamp(2rem, 4vw, 3rem);
          font-weight: 700;
          color: #f3f5f4;
          line-height: 1;
        }

        .blog-hero__panel-note {
          color: rgba(219, 228, 224, 0.7);
          font-size: 0.82rem;
          line-height: 1.6;
        }

        .blog-toolbar {
          margin-top: 24px;
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .blog-toolbar__search {
          display: flex;
        }

        .blog-toolbar__search input {
          width: 100%;
          height: 58px;
          border: 1px solid rgba(231, 226, 216, 0.11);
          border-radius: 0;
          background: rgba(13, 13, 12, 0.92);
          color: var(--text-primary, #e7e7e7);
          font-size: 1.02rem;
          padding: 0 18px;
          outline: none;
          box-shadow: inset 0 0 0 1px rgba(212, 154, 123, 0.02);
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .blog-toolbar__search input:focus {
          border-color: rgba(212, 154, 123, 0.38);
          box-shadow: 0 0 0 3px rgba(212, 154, 123, 0.07);
        }

        .blog-toolbar__search input::placeholder {
          color: rgba(214, 221, 218, 0.5);
        }

        .blog-toolbar__filters {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .blog-filter-btn {
          appearance: none;
          border: 1px solid rgba(231, 226, 216, 0.11);
          background: rgba(13, 13, 12, 0.92);
          color: rgba(231, 226, 216, 0.8);
          border-radius: 0;
          padding: 10px 16px;
          font-size: 0.84rem;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .blog-filter-btn:hover {
          border-color: rgba(212, 154, 123, 0.26);
          color: #f0f5f1;
        }

        .blog-filter-btn.active {
          background: linear-gradient(135deg, rgba(212, 154, 123, 0.12), rgba(212, 154, 123, 0.04));
          border-color: rgba(212, 154, 123, 0.42);
          color: var(--accent-green, #d49a7b);
          box-shadow: 0 0 22px rgba(212, 154, 123, 0.07);
        }

        .blog-grid {
          margin-top: 24px;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 18px;
        }

        .blog-empty {
          grid-column: 1 / -1;
          padding: 42px 24px;
          text-align: center;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 18px;
          background: rgba(10, 13, 11, 0.72);
        }

        .blog-empty h3 {
          margin: 0 0 8px;
          color: #f3f5f4;
          font-size: 1.65rem;
        }

        .blog-empty p {
          margin: 0;
          color: rgba(223, 232, 229, 0.74);
        }

        @media (max-width: 980px) {
          .blog-hero {
            grid-template-columns: 1fr;
          }

          .blog-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 640px) {
          .blog-page-shell {
            padding-top: 18px;
          }

          .blog-shell {
            padding: 0 12px;
          }

          .blog-hero {
            padding: 22px 20px;
          }

          .blog-grid {
            grid-template-columns: 1fr;
          }

          .blog-hero__stats {
            gap: 12px;
          }

          .blog-hero__stat {
            flex: 1 1 calc(50% - 12px);
          }
        }
      `}</style>

      <div className="blog-shell">
        <section className="blog-hero">
          <div className="blog-hero__content">
            <span className="blog-hero__badge">ИНСТРУКЦИИ / ОБЗОРЫ / НОВОСТИ</span>

            <SeoHeading
              pageKey="blog"
              className="blog-hero__title"
              fallback="Игровой журнал"
            />
            <p className="blog-hero__text">
              Практические разборы, инструкции и новости каталога. Найдите материал по теме или категории.
            </p>
          </div>

          <div className="blog-hero__side">
            <div className="blog-hero__panel">
              <span className="blog-hero__panel-label">Материалов по текущему запросу</span>
              <div className="blog-hero__panel-value">{filteredArticles.length}</div>
              <div className="blog-hero__panel-note">
                Результаты обновляются при поиске и выборе категории.
              </div>
            </div>
          </div>
        </section>

        <section className="blog-toolbar">
          <div className="blog-toolbar__search">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Поиск по материалам блога"
              placeholder="Найти инструкцию или тему"
            />
          </div>

          <div className="blog-toolbar__filters">
            {allCategories.map((category) => (
              <button
                key={category.alias}
                type="button"
                className={`blog-filter-btn ${
                  activeCategory === category.alias ? "active" : ""
                }`}
                onClick={() => setActiveCategory(category.alias)}
              >
                {category.name}
              </button>
            ))}
          </div>
        </section>

        <section className="blog-grid">
          {loading && (
            <div className="blog-empty">
              <h3>Загрузка...</h3>
            </div>
          )}

          {!loading && error && (
            <div className="blog-empty">
              <h3>Не удалось загрузить материалы</h3>
              <p>{error}</p>
            </div>
          )}

          {!loading && !error && filteredArticles.length > 0 && (
            filteredArticles.map((article) => (
              <BlogCard key={article.id} article={article} />
            ))
          )}

          {!loading && !error && filteredArticles.length === 0 && (
            <div className="blog-empty">
              <h3>Материалов по этому запросу нет</h3>
              <p>Измените поисковый запрос или выберите другую категорию.</p>
            </div>
          )}
        </section>
      </div>
      <div className="blog-shell">
        <SeoTextBlock pageKey="blog" />
      </div>
    </div>
  );
}