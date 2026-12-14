import { NavLink } from "react-router-dom"
import { useContext, useState } from "react"
import { FiMenu, FiShoppingBag, FiUser } from "react-icons/fi"
import eskimoLogo from "../../images/eskimo-logo.png"
import SideBar from "./components/SideBar/SideBar"
import Cart from "./components/SideBar/components/Cart"
import HeaderSide from "./components/SideBar/components/HeaderSide"
import AccountMenu from "../Account/AccountMenu"
import CurrentCartContext from "../../contexts/CurrentCartContext"

export default function Header({ onOpenSideBar, onCloseSideBar, sideBar, onLogout }) {
    const { isLoggedIn, isCheckingAuth, currentClient, cart } = useContext(CurrentCartContext)
    const [headerSide, setHeaderSide] = useState(false)
    const count = Array.isArray(cart) ? cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) : 0
    const linkClass = ({ isActive }) => "header__nav-link" + (isActive ? " header__nav-link--active" : "")
    function openCart() {
        setHeaderSide(false)
        onOpenSideBar({ children: <Cart onCloseSideBar={onCloseSideBar} /> })
    }
    function openAccount() {
        setHeaderSide(false)
        onOpenSideBar({ variant: "account", children: <AccountMenu currentClient={currentClient} onCloseSideBar={onCloseSideBar} onLogout={onLogout} /> })
    }
    return (
        <>
            <header className="header storefront-header">
                <NavLink to="/" className="header__title-container storefront-brand" aria-label="Eskimó Campinho — início">
                    <img src={eskimoLogo} alt="Eskimó Sorveteria" className="header__logo" />
                    <span className="storefront-brand__text"><strong>Eskimó</strong><small>Estrada do Campinho</small></span>
                </NavLink>
                <nav className="header__nav storefront-nav" aria-label="Navegação principal">
                    <NavLink to="/" end className={linkClass}>Início</NavLink>
                    <NavLink to="/catalog" className={linkClass}>Catálogo</NavLink>
                    <button type="button" className="header__nav-link storefront-about-disabled" disabled title="Temporariamente indisponível">Sobre</button>
                </nav>
                <div className="storefront-header__actions">
                    {isCheckingAuth ? <span className="storefront-auth-loading">Aguarde...</span> : isLoggedIn ? (
                        <button type="button" className="storefront-account" onClick={openAccount} aria-label="Abrir minha conta"><FiUser aria-hidden="true"/><span>{currentClient?.name?.split(" ")[0] || "Minha conta"}</span></button>
                    ) : (
                        <NavLink to="/sign" className="storefront-account" aria-label="Entrar na minha conta"><FiUser aria-hidden="true"/><span>Entrar</span></NavLink>
                    )}
                    <button type="button" className="header__nav-cart storefront-cart" onClick={openCart} aria-label={"Carrinho: " + count + " itens"}><FiShoppingBag aria-hidden="true"/><span>Carrinho</span><b>{count}</b></button>
                    <button type="button" className="storefront-mobile-menu" onClick={() => setHeaderSide(true)} aria-label="Abrir menu" aria-expanded={headerSide}><FiMenu aria-hidden="true"/></button>
                </div>
            </header>
            {sideBar && <SideBar children={sideBar.children} onCloseSideBar={onCloseSideBar} variant={sideBar.variant} />}
            {headerSide && !sideBar && <HeaderSide setHeaderSide={setHeaderSide} onOpenSideBar={openCart} onOpenAccount={openAccount} isLoggedIn={isLoggedIn} isCheckingAuth={isCheckingAuth} />}
        </>
    )
}
