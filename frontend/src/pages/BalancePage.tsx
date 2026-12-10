import { useEffect } from "react";
import AccountLayout from "../components/AccountLayout";
import { useAuth } from "../store/auth";

export default function BalancePage() {
  const { user, loadMe } = useAuth();
  const balanceRub = `${Number(user?.balance || 0).toLocaleString("ru-RU", {
    maximumFractionDigits: 2,
  })} ₽`;

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  return (
    <AccountLayout activeSection="balance">
      <div className="lk-card-title">Пополнить баланс</div>
      <div className="lk-card-sub">Пополнение баланса выполняется вручную через Telegram.</div>

      <div className="lk-topup-balances">
        <div className="lk-topup-balance">
          <div className="lk-topup-balance-label">Баланс RUB</div>
          <div className="lk-topup-balance-val">{balanceRub}</div>
        </div>
      </div>

      <section className="manual-payment-card" role="note">
        <span className="manual-payment-card__label">Ручная оплата</span>
        <h2>Напишите нам для пополнения</h2>
        <p>Напишите в ЛС @magiccheat для оплаты и пополнения баланса личного кабинета</p>
        <a
          className="lk-topup-submit"
          href="https://t.me/magiccheat"
          target="_blank"
          rel="noopener noreferrer"
        >
          Написать в Telegram
        </a>
      </section>
    </AccountLayout>
  );
}
