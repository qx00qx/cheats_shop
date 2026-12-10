import { NavLink, Link, Navigate, Routes, Route } from "react-router-dom";
import AdminDashboard from "./AdminDashboard";
import AdminGames from "./AdminGames";
import AdminProducts from "./AdminProducts";
import AdminOrders from "./AdminOrders";
import AdminUsers from "./AdminUsers";
import AdminPayouts from "./AdminPayouts";
import AdminEmailer from "./AdminEmailer";
import AdminHomepage from "./AdminHomepage";
import AdminArticles from "./AdminArticles";
import AdminAccounting from "./AdminAccounting";
import AdminSeo from "./AdminSeo";
import { useAuth } from "../store/auth";

export default function AdminLayout() {
  const { user } = useAuth();
  const supportOnly = Boolean(user?.is_support && !user.is_admin);
  const adminNavigation = [
    { to: "/asdnrwe", label: "Дашборд", end: true },
    { to: "/asdnrwe/games", label: "Игры" },
    { to: "/asdnrwe/products", label: "Читы и товары" },
    { to: "/asdnrwe/orders", label: "Заказы" },
    { to: "/asdnrwe/users", label: "Пользователи" },
    { to: "/asdnrwe/payouts", label: "Выплаты" },
    { to: "/asdnrwe/accounting", label: "Бухгалтерия" },
    { to: "/asdnrwe/emailer", label: "Рассылки" },
    { to: "/asdnrwe/homepage", label: "Настройка главной" },
    { to: "/asdnrwe/articles", label: "Статьи" },
    { to: "/asdnrwe/seo", label: "SEO" },
  ];
  const navigation = supportOnly
    ? [
        { to: "/asdnrwe/products", label: "Читы и товары" },
        { to: "/asdnrwe/orders", label: "История покупок" },
      ]
    : adminNavigation;

  return (
    <div className="container admin-shell">
      <div className="admin-shell__layout">
        <aside className="admin-shell__sidebar">
          <h2 className="page-title" style={{ fontSize: 20 }}>РђРґРјРёРЅРєР°</h2>
          <nav className="admin-shell__nav" aria-label="Разделы админки">
            {navigation.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `btn-ghost${isActive ? " is-active" : ""}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <Link className="admin-shell__store-link" to="/">
            ← Открыть витрину
          </Link>
        </aside>
        <section>
          <Routes>
            <Route
              index
              element={supportOnly ? <Navigate to="/asdnrwe/products" replace /> : <AdminDashboard />}
            />
            {!supportOnly && <Route path="games" element={<AdminGames />} />}
            <Route path="products" element={<AdminProducts />} />
            <Route path="orders" element={<AdminOrders />} />
            {!supportOnly && <Route path="users" element={<AdminUsers />} />}
            {!supportOnly && <Route path="payouts" element={<AdminPayouts />} />}
            {!supportOnly && <Route path="accounting" element={<AdminAccounting />} />}
            {!supportOnly && <Route path="emailer" element={<AdminEmailer />} />}
            {!supportOnly && <Route path="homepage" element={<AdminHomepage />} />}
            {!supportOnly && <Route path="articles" element={<AdminArticles />} />}
            {!supportOnly && <Route path="seo" element={<AdminSeo />} />}
            <Route
              path="*"
              element={<Navigate to={supportOnly ? "/asdnrwe/products" : "/asdnrwe"} replace />}
            />
          </Routes>
        </section>
      </div>
    </div>
  );
}