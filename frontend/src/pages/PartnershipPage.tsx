import Seo from "../components/Seo";
import {
  BonusBottomCta,
  BonusHero,
  BonusHeroCard,
  BonusInfoCards,
  BonusProgramCard,
  BonusSectionHeading,
  BonusSteps,
} from "../components/BonusBlocks";

const mediaSteps = [
  {
    number: "01",
    title: "Оставь заявку",
    text: "Напиши в Telegram и кратко опиши канал, площадку и формат контента.",
  },
  {
    number: "02",
    title: "Покажи контент",
    text: "Пришли ссылку на канал и примеры публикаций, чтобы мы оценили тематику и формат.",
  },
  {
    number: "03",
    title: "Согласуй условия",
    text: "До публикации мы подтвердим продукт, требования к материалу и порядок расчёта вознаграждения.",
  },
];

const mediaEvents = [
  { number: "01", title: "Ключи для обзора", text: "Для подготовки контента", reward: "Бесплатно" },
  { number: "02", title: "Скидка на каталог", text: "Для участников медиа-программы", reward: "25%" },
  { number: "03", title: "Роль в Telegram", text: "Отметка в сообществе MAGICCHEAT", reward: "Роль" },
];

const applicationDetails = [
  {
    number: "01",
    title: "Напиши нам",
    text: "Расскажи в Telegram, почему хочешь вступить в медиа-программу MAGICCHEAT.",
  },
  {
    number: "02",
    title: "Поделись каналом",
    text: "Добавь ссылку на YouTube-канал или другую площадку, где публикуешь контент.",
  },
  {
    number: "03",
    title: "Покажи примеры",
    text: "Пришли несколько своих материалов. Мы рассмотрим заявку и свяжемся с тобой.",
  },
];

const priorityGames = [
  "Valorant",
  "Rust",
  "Escape from Tarkov",
  "Arena Breakout",
  "War Dogs",
  "Другие популярные проекты",
];

const applicationLink = (
  <a href="https://t.me/magiccheat" target="_blank" rel="noreferrer" className="bonus-text-link">
    Подать заявку <span aria-hidden="true">↗</span>
  </a>
);

export default function PartnershipPage() {
  return (
    <div className="bonus-page partnership-page">
      <Seo
        pageKey="partnership"
        title="Партнёрство и медиа-команда"
        description="Медиа-программа MAGICCHEAT: продукты для записи контента, вознаграждение за просмотры и скидка на цифровые предложения."
        canonicalPath="/partnership"
      />

      <BonusHero
        kicker="MAGICCHEAT media team"
        title={<>Медиа-программа<br /><span>MAGICCHEAT</span></>}
        lead="Создавай контент о любимых играх вместе с MAGICCHEAT. Мы предоставляем продукты для записи видео и вознаграждение за просмотры."
        actions={(
          <>
            <a href="https://t.me/magiccheat" target="_blank" rel="noreferrer" className="catalog-hero-button">
              Подать заявку <span aria-hidden="true">↗</span>
            </a>
            <a href="#media-team" className="bonus-button btn-ghost">Что мы предлагаем</a>
          </>
        )}
        visual={(
          <BonusHeroCard
            media
            label="Для авторов контента"
            status="Набор открыт"
            rate="750–1 000 ₽"
            rateText={<>за каждые 1 000 просмотров<br />на YouTube</>}
            events={mediaEvents}
            ariaLabel="Условия для медиа-программы MAGICCHEAT"
          />
        )}
        stats={[
          { value: "750–1 000 ₽", label: "за 1 000 просмотров на YouTube" },
          { value: "Ключи", label: "бесплатно для записи видео" },
          { value: "25%", label: "скидка на весь каталог MAGICCHEAT" },
        ]}
      />

      <section className="bonus-section bonus-container">
        <BonusSectionHeading
          kicker="Как вступить"
          title="Три шага в медиа-команду"
          description="Расскажи о своём канале и покажи, что уже умеешь."
        />
        <BonusSteps steps={mediaSteps} />
      </section>

      <section className="bonus-section bonus-container" id="media-team">
        <BonusSectionHeading
          kicker="Что мы предлагаем"
          title="Условия для авторов"
          description="Поддержка для твоего контента и дополнительные условия для авторов."
        />
        <div className="bonus-program-grid">
          <BonusProgramCard
            accent
            label="Доход и продукты"
            title="Зарабатывай на своём контенте"
            text="Записывай видео о продуктах MAGICCHEAT и получай оплату за просмотры на YouTube."
            highlight={<><strong>750–1 000 ₽</strong><span>за каждые 1 000 просмотров<br />на YouTube</span></>}
            items={[
              "Бесплатные ключи на продукты для записи видео",
              "Оплата от 750 до 1 000 ₽ за каждые 1 000 просмотров на YouTube",
            ]}
            link={applicationLink}
          />
          <BonusProgramCard
            label="Привилегии команды"
            title="Дополнительные условия"
            text="Участники медиа-программы получают постоянную скидку и выделение в сообществе."
            highlight={<><strong>25%</strong><span>скидка на весь каталог<br />MAGICCHEAT</span></>}
            items={[
              "Скидка 25% на весь каталог MAGICCHEAT",
              "Кастомная роль с выделением в нашем Telegram-чате",
            ]}
            link={(
              <a href="#application" className="bonus-text-link">
                Как подать заявку <span aria-hidden="true">↓</span>
              </a>
            )}
          />
        </div>

        <div className="media-games">
          <div>
            <span className="bonus-card-label">Приоритетный контент</span>
            <h3>Игры для твоих видео</h3>
            <p>Можно предложить и другой популярный проект — расскажи о своей идее в заявке.</p>
          </div>
          <div className="media-games__list">
            {priorityGames.map((game) => <span key={game}>{game}</span>)}
          </div>
        </div>
      </section>

      <section className="bonus-section bonus-container" id="application">
        <BonusSectionHeading kicker="Как подать заявку" title="Что отправить нам" />
        <BonusInfoCards items={applicationDetails} />
      </section>

      <BonusBottomCta
        kicker="MAGICCHEAT media"
        title={<>Создавай контент.<br />Зарабатывай на том, что любишь.</>}
        text="Отправь ссылку на канал и примеры работ — мы рассмотрим заявку и свяжемся с тобой."
        action={(
          <a href="https://t.me/magiccheat" target="_blank" rel="noreferrer" className="catalog-hero-button">
            Написать в Telegram <span aria-hidden="true">↗</span>
          </a>
        )}
      />
    </div>
  );
}
