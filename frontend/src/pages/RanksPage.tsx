import { Link } from "react-router-dom";
import Seo from "../components/Seo";
import { useAuth } from "../store/auth";

const ranks = [
  { level: "01", name: "Ученик", threshold: 0, discount: 0, privilege: "Базовый доступ к каталогу" },
  { level: "02", name: "Чародей", threshold: 1000, discount: 5, privilege: "Скидка 5% на подходящие покупки" },
  { level: "03", name: "Арканист", threshold: 2500, discount: 7.5, privilege: "Скидка 7,5% и ранний доступ" },
  { level: "04", name: "Хранитель", threshold: 5000, discount: 10, privilege: "Скидка 10% и приоритетная поддержка" },
  { level: "05", name: "Архимаг", threshold: 15000, discount: 15, privilege: "Скидка 15%, закрытые акции и эксклюзивные элементы" },
];

function getRank(totalSpent: number) {
  return ranks.reduce((current, rank) =>
    totalSpent >= rank.threshold ? rank : current,
  ranks[0]);
}

function formatRub(value: number) {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

export default function RanksPage() {
  const { user } = useAuth();
  const spent = Number(user?.total_spent || 0);
  const current = getRank(spent);
  const next = ranks.find((rank) => rank.threshold > spent);
  const progressStart = current.threshold;
  const progressEnd = next?.threshold || spent;
  const progress = next
    ? Math.max(0, Math.min(100, ((spent - progressStart) / (progressEnd - progressStart)) * 100))
    : 100;

  return (
    <div className="ranks-page">
      <Seo
        pageKey="ranks"
        title="Система рангов MAGICCHEAT"
        description="Ранги MAGICCHEAT: пороги покупок, привилегии и прогресс пользователя."
        canonicalPath="/ranks"
      />
      <section className="ranks-hero">
        <p className="ranks-kicker">MAGICCHEAT / система рангов</p>
        <h1>Растите ранг вместе с покупками</h1>
        <p>Сумма успешных покупок сохраняется и открывает новые привилегии автоматически.</p>
      </section>

      {user && (
        <section className="rank-progress" aria-label="Прогресс ранга">
          <div>
            <span>Ваш ранг</span>
            <strong>{current.name}</strong>
          </div>
          <div className="rank-progress__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <p>
            Потрачено <strong>{formatRub(spent)}</strong>
            {next ? ` · до ранга «${next.name}»: ${formatRub(Math.max(0, next.threshold - spent))}` : " · достигнут максимальный ранг"}
          </p>
        </section>
      )}

      <section className="ranks-grid" aria-label="Уровни рангов">
        {ranks.map((rank) => (
          <article className={`rank-card${current.level === rank.level ? " is-current" : ""}`} key={rank.level}>
            <div className="rank-card__top">
              <span>{rank.level}</span>
              {current.level === rank.level && <span className="rank-card__status">Текущий ранг</span>}
            </div>
            <h2>{rank.name}</h2>
            <p>От {formatRub(rank.threshold)}</p>
            <strong className="rank-card__discount">{rank.discount}%</strong>
            <span>скидка ранга</span>
            <ul>
              <li>{rank.privilege}</li>
            </ul>
          </article>
        ))}
      </section>

      <section className="rank-rules">
        <h2>Как работает система</h2>
        <div>
          <article><span>01</span><h3>Накопление</h3><p>Сумма подтверждённых покупок сохраняется на аккаунте.</p></article>
          <article><span>02</span><h3>Пересчёт</h3><p>Ранг обновляется автоматически после успешного заказа.</p></article>
          <article><span>03</span><h3>Привилегии</h3><p>Скидка ранга применяется к подходящим новым покупкам.</p></article>
        </div>
      </section>

      <div className="ranks-cta">
        {user ? (
          <Link className="catalog-hero-button" to="/profile/bonuses">Посмотреть мои бонусы</Link>
        ) : (
          <Link className="catalog-hero-button" to="/login">Войти и посмотреть прогресс</Link>
        )}
      </div>
    </div>
  );
}
