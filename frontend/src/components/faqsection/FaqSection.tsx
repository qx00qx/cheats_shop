import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import IceCrystal from "../IceCrystal";
import "./FaqSection.css";

type FaqItem = {
  question: string;
  answer: string;
};

type CrystalOffsetStyle = CSSProperties & {
  "--crystal-approach-x": string;
  "--crystal-approach-y": string;
};

const faqItems: FaqItem[] = [
  {
    question: "Что стоит проверить перед покупкой?",
    answer:
      "Ознакомьтесь с описанием товара, совместимостью, отметкой статуса и условиями доступа на его странице. Если какая-либо информация неясна, уточните её у поддержки до оформления заказа.",
  },
  {
    question: "Как найти предложение для нужной игры?",
    answer:
      "Откройте каталог и выберите игру. На странице игры можно сравнить доступные предложения и перейти к подробностям каждого товара.",
  },
  {
    question: "Как проходит оформление заказа?",
    answer:
      "Выберите предложение, проверьте его описание и условия, затем следуйте шагам оформления на сайте. Перед оплатой проверьте состав заказа и выбранный способ оплаты.",
  },
  {
    question: "Куда обратиться, если нужна помощь?",
    answer:
      "Свяжитесь с поддержкой через сайт или Telegram. Укажите игру и название предложения — так специалистам будет проще разобраться в вопросе.",
  },
  {
    question: "Где посмотреть правила оплаты и возврата?",
    answer:
      "Актуальные условия указаны на сайте и в пользовательском соглашении. Если у вас остались вопросы по конкретному заказу, обратитесь в поддержку до оплаты.",
  },
];

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [targetIndex, setTargetIndex] = useState<number | null>(null);
  const [approachedIndex, setApproachedIndex] = useState<number | null>(null);
  const [crystalOffset, setCrystalOffset] = useState({ x: 0, y: 0 });
  const [isReturning, setIsReturning] = useState(false);
  const questionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const guideStageRef = useRef<HTMLDivElement>(null);
  const selectedIndex = targetIndex ?? openIndex ?? approachedIndex ?? 0;

  useLayoutEffect(() => {
    if (approachedIndex === null) {
      setCrystalOffset((current) =>
        current.x === 0 && current.y === 0 ? current : { x: 0, y: 0 },
      );
      return;
    }

    const question = questionRefs.current[approachedIndex];
    const stage = guideStageRef.current;
    if (!question || !stage) return;

    const questionBounds = question.getBoundingClientRect();
    const stageBounds = stage.getBoundingClientRect();
    const questionCenter = questionBounds.top + questionBounds.height / 2;
    const stageCenter = stageBounds.top + stageBounds.height / 2;
    const y = Math.max(-64, Math.min(64, (questionCenter - stageCenter) * 0.35));

    setCrystalOffset({
      x: -Math.min(58, stageBounds.width * 0.14),
      y,
    });
  }, [approachedIndex, openIndex, targetIndex]);

  useEffect(() => {
    if (targetIndex !== null || openIndex !== null || approachedIndex === null) {
      setIsReturning(false);
      return;
    }

    const idleTimer = window.setTimeout(() => setIsReturning(true), 5000);
    return () => window.clearTimeout(idleTimer);
  }, [approachedIndex, openIndex, targetIndex]);

  useEffect(() => {
    if (!isReturning) return;

    const returnTimer = window.setTimeout(() => {
      setApproachedIndex(null);
      setCrystalOffset({ x: 0, y: 0 });
      setIsReturning(false);
    }, 1250);
    return () => window.clearTimeout(returnTimer);
  }, [isReturning]);

  const toggleQuestion = (index: number) => {
    if (openIndex === index) {
      setOpenIndex(null);
      setTargetIndex(null);
      return;
    }

    setOpenIndex(index);
  };

  const focusQuestion = (index: number) => {
    setTargetIndex(index);
    setApproachedIndex(index);
  };

  const activeQuestion = targetIndex ?? openIndex ?? approachedIndex;
  const hasActiveQuestion = activeQuestion !== null;

  const crystalStyle: CrystalOffsetStyle = {
    "--crystal-approach-x": `${crystalOffset.x}px`,
    "--crystal-approach-y": `${crystalOffset.y}px`,
  };

  return (
    <section className="newhome-section newhome-section--faq ice-faq">
      <div className="newhome-faq">
        <header className="ice-faq__intro">
          <p className="ice-faq__eyebrow">
            <span>ICE PROTOCOL / FAQ</span>
            <span>FIELD GUIDE · 05 FILES</span>
          </p>
          <h2 className="newhome-faq__title">Частые вопросы</h2>
          <p className="newhome-faq__subtitle">
            Пять коротких брифингов — от выбора игры до условий заказа.
          </p>
        </header>

        <div id="faqList" className="newhome-faq__list ice-faq__list">
          {faqItems.map((item, index) => {
            const isOpen = openIndex === index;
            const isSelected = targetIndex === index;
            const panelId = `faq-panel-${index}`;
            const fileNumber = String(index + 1).padStart(2, "0");

            return (
              <article
                key={item.question}
                className={`newhome-faq-item ${isOpen ? "is-open" : ""} ${isSelected ? "is-selected" : ""}`}
                onPointerEnter={() => focusQuestion(index)}
                onPointerLeave={() => setTargetIndex(null)}
              >
                <button
                  type="button"
                  ref={(element) => { questionRefs.current[index] = element; }}
                  className="newhome-faq-item__question"
                  onClick={() => toggleQuestion(index)}
                  onFocus={() => focusQuestion(index)}
                  onBlur={() => setTargetIndex(null)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                >
                  <span className="ice-faq-item__index">
                    <span>{fileNumber}</span>
                    <span>FILE</span>
                  </span>
                  <span className="ice-faq-item__text">{item.question}</span>
                  <span className="ice-faq-item__toggle">
                    {isOpen && (
                      <span className="ice-faq-item__toggle-label">
                        <i aria-hidden="true">✓</i>
                        Понятно
                      </span>
                    )}
                    <span className="newhome-faq-item__arrow" aria-hidden="true">
                      <svg width="18" height="18" fill="none" viewBox="0 0 24 24">
                        <path
                          d="M9 5l7 7-7 7"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </span>
                </button>

                <div id={panelId} className="newhome-faq-item__answer-wrap" aria-hidden={!isOpen}>
                  <div className="newhome-faq-item__answer">
                    <div className="ice-faq-item__answer-head">
                      <span>ОТВЕТ</span>
                      <span>0{index + 1} / 05</span>
                    </div>
                    <p>{item.answer}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <aside
          className={`ice-faq-guide ${targetIndex !== null ? "is-targeting" : ""} ${approachedIndex !== null ? "is-approaching" : ""} ${isReturning ? "is-returning" : ""} ${openIndex !== null ? "has-open-file" : ""}`}
          data-file={selectedIndex + 1}
          style={crystalStyle}
          aria-label="Ледяной кристалл-проводник"
        >
          <div className="ice-faq-guide__topline">
            <span><i aria-hidden="true" /> ICE CORE / A-01</span>
            <span>
              {targetIndex !== null
                ? "TARGET LOCKED"
                : openIndex !== null
                  ? "BRIEFING ACTIVE"
                    : approachedIndex !== null
                      ? "LAST TARGET"
                      : "STANDBY"}
            </span>
          </div>

          <div className="ice-faq-guide__stage" ref={guideStageRef} aria-hidden="true">
            <span className="ice-faq-guide__orbit ice-faq-guide__orbit--outer" />
            <span className="ice-faq-guide__orbit ice-faq-guide__orbit--inner" />
            <span className="ice-faq-guide__shard ice-faq-guide__shard--left" />
            <span className="ice-faq-guide__shard ice-faq-guide__shard--right" />
            <IceCrystal className="ice-faq-guide__crystal" />
            <span className="ice-faq-guide__beacon">✦</span>
          </div>

          <div className="ice-faq-guide__briefing" aria-live="polite">
            <span>
              {hasActiveQuestion
                ? `ACTIVE FILE / ${String(selectedIndex + 1).padStart(2, "0")}`
                : "HOVER TO SCAN / 00"}
            </span>
            <strong>
              {hasActiveQuestion
                ? faqItems[selectedIndex].question
                : "Наведите на вопрос, чтобы увидеть ответ"}
            </strong>
            <div className="ice-faq-guide__progress" aria-hidden="true">
              {faqItems.map((item, index) => (
                <i
                  className={hasActiveQuestion && index === selectedIndex ? "is-active" : ""}
                  key={item.question}
                />
              ))}
            </div>
          </div>

        </aside>
      </div>
    </section>
  );
}