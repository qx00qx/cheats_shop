import { Outlet, useLocation } from "react-router-dom";
import Header from "./Header";
import Footer from "./Footer";
import { ToastContainer } from "./Toast";
import { Modal } from "./Modal";
import JivoChat from "./JivoChat";
import ContactPromoBanner from "./ContactPromoBanner";
import IceCompanionProvider from "./IceCompanion";
import LayoutSnow from "./LayoutSnow";
import SceneTransition from "./SceneTransition";

export default function Layout() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/asdnrwe");
  const hideFooter = location.pathname === "/login" || location.pathname === "/register" || isAdmin;
  const hideJivo = location.pathname === "/login" || location.pathname === "/register" || location.pathname === "/reset-password" || location.pathname.startsWith("/asdnrwe");

  return (
    <div className="app">
      {!hideJivo && <JivoChat />}
      {isAdmin ? (
        <>
          <Header />
          <main>
            <Outlet />
          </main>
        </>
      ) : (
        <IceCompanionProvider>
          <div className="site-layout-frame">
            <LayoutSnow />
            <Header />
            <main className="scene-viewport">
              <SceneTransition>
                <Outlet />
              </SceneTransition>
            </main>
            {!hideFooter && <Footer />}
          </div>
        </IceCompanionProvider>
      )}
      <ToastContainer />
      <Modal />
      <ContactPromoBanner />
    </div>
  );
}