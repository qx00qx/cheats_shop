import { Link } from "react-router-dom";
import { useState } from "react";
import SupportModal from "./SupportModal";
import { useAuth } from "../store/auth";

export default function Footer() {
  const { user } = useAuth();
  const [supportOpen, setSupportOpen] = useState(false);

  return (
    <>
      <footer className="footer">
        <div className="footer__arcane" aria-hidden="true" />
        <div className="container">
          <section className="footer__top">
            <div className="footer__brand">
              <span className="footer__kicker">ICE CHEATS / 2026</span>
              <strong className="footer__wordmark">ICE CHEATS</strong>
              <p>Каталог цифровых предложений для популярных игр с описаниями, условиями и поддержкой при оформлении заказа.</p>
            </div>
            <div className="footer__social">
              <span className="footer__kicker">Наши социальные сети</span>
              <a href="https://t.me/magiccheat" target="_blank" rel="noopener noreferrer" aria-label="Telegram ICE CHEATS">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M11.944 0A12 12 0 1 0 24 12 12 12 0 0 0 11.944 0Zm5.962 8.224c-.17 1.903-.964 6.503-1.362 8.627-.169.899-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.654-1.125-2.68-1.8-1.185-.78-.417-1.21.259-1.911.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212-.069-.062-.173-.041-.248-.024-.106.024-1.793 1.139-5.061 3.345-.479.329-.912.49-1.302.481-.428-.009-1.251-.242-1.864-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.634.1-.002.321.023.465.14.121.1.155.235.172.325Z"/>
                </svg>
                <span>Telegram</span>
                <b aria-hidden="true">↗</b>
              </a>
            </div>
          </section>
          <div className="footer__global">
            <div className="footer__links">
              <h3>Навигация</h3>
              <ul>
                <li><Link to="/catalog">Каталог</Link></li>
                <li><Link to={user ? "/profile/balance" : "/login"}>{user ? "Личный кабинет" : "Войти в кабинет"}</Link></li>
                <li><a href="#support" onClick={(e) => { e.preventDefault(); setSupportOpen(true); }}>Поддержка</a></li>
                <li><Link to="/blogs">Блог</Link></li>
                <li><Link to="/accounts">Аккаунты</Link></li>
                <li><Link to="/status">Статусы</Link></li>
              </ul>
            </div>
            <div className="footer__links">
              <h3>Другое</h3>
              <ul>
                <li><a href="https://t.me/magiccheat" target="_blank" rel="noopener noreferrer">Telegram</a></li>
              </ul>
            </div>
            <div className="footer__links">
              <h3>Политика</h3>
              <ul>
                <li><Link to="/privacy">Политика конфиденциальности</Link></li>
                <li><Link to="/user-agreement">Пользовательское соглашение</Link></li>
              </ul>
            </div>
          </div>
          <hr />
          <div className="footer__copy">
            <span>ICE CHEATS © 2026. Все права защищены</span>
            <span>
              <ul>
                <li><a href="https://t.me/magiccheat" target="_blank" rel="noopener noreferrer">Telegram</a></li>
              </ul>
            </span>
          </div>
        </div>
      </footer>
      <SupportModal isOpen={supportOpen} onClose={() => setSupportOpen(false)} />
    </>
  );
}
