export default function DemoModeNotice() {
  return (
    <div className="demo-mode-notice" role="status" aria-live="polite">
      <span className="demo-mode-notice__mark" aria-hidden="true">i</span>
      <span className="demo-mode-notice__text">
        <strong>Демо-режим.</strong> Сервер данных недоступен: показаны примеры товаров,
        покупки отключены.
      </span>
      <button
        className="demo-mode-notice__retry"
        type="button"
        onClick={() => window.location.reload()}
      >
        Проверить снова
      </button>
    </div>
  );
}
