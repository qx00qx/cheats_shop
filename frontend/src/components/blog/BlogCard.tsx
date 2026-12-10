import { Link } from "react-router-dom";
import type { PointerEvent } from "react";
import type { BlogArticleListItem } from "../../types/blog";

interface BlogCardProps {
  article: BlogArticleListItem;
}

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function handleCardPointerMove(event: PointerEvent<HTMLElement>) {
  if (event.pointerType === "touch") return;

  const bounds = event.currentTarget.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;

  const horizontalPosition = (event.clientX - bounds.left) / bounds.width;
  const verticalPosition = (event.clientY - bounds.top) / bounds.height;
  event.currentTarget.style.setProperty(
    "--blog-tilt-x",
    `${(0.5 - verticalPosition) * 7}deg`,
  );
  event.currentTarget.style.setProperty(
    "--blog-tilt-y",
    `${(horizontalPosition - 0.5) * 10}deg`,
  );
}

function resetCardTilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty("--blog-tilt-x", "0deg");
  event.currentTarget.style.setProperty("--blog-tilt-y", "0deg");
}

export default function BlogCard({ article }: BlogCardProps) {
  const date = formatDate(article.published_at ?? article.created_at);

  return (
    <article
      className="blog-card"
      onPointerMove={handleCardPointerMove}
      onPointerLeave={resetCardTilt}
    >
      <div className="blog-card__top">
        <span className="blog-card__category">{article.category_name}</span>
        <span className="blog-card__date">{date}</span>
      </div>

      <h3 className="blog-card__title">{article.name}</h3>
      <p className="blog-card__excerpt">{article.excerpt}</p>

      <div className="blog-card__footer">
        <span className="blog-card__meta">БЛОГ / MAGICCHEAT</span>
        <Link to={`/blogs/${article.alias}`} className="blog-card__button">
          Открыть материал
        </Link>
      </div>
    </article>
  );
}