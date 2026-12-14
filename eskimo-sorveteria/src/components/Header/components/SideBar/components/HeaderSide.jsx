import { handleOverlayLink } from "../../../../../utils/overlayNavigation"
import usePopupHistory from "../../../../../hooks/usePopupHistory"
import { useEffect } from "react"
import { NavLink, useNavigate } from "react-router-dom"
import { FiX, FiShoppingBag, FiUser } from "react-icons/fi"
import eskimoLogo from "../../../../../images/eskimo-logo.png"

export default function HeaderSide({ setHeaderSide, onOpenSideBar, onOpenAccount, isLoggedIn, isCheckingAuth }) {
    const close = () => setHeaderSide(false)

    const navigate = useNavigate()

    usePopupHistory(close)
    useEffect(() => {
        const onKey = event => { if (event.key === "Escape") setHeaderSide(false) }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
    }, [setHeaderSide])
    return (
        <div className="headerside storefront-mobile-overlay" onClick={event => { if (event.target === event.currentTarget) close() }}>
            <nav className="headerside__container" aria-label="Menu de navegação">
                <div className="headerside__title-container">
                    <img src={eskimoLogo} alt="Eskimó Sorveteria" className="header__logo" />
                    <strong>Campinho</strong>
                    <button type="button" className="headerside__close" onClick={close} aria-label="Fechar menu"><FiX /></button>
                </div>
                <NavLink to="/" end className="headerside__nav-link" onClick={event =>
                        handleOverlayLink(
                            event,
                            navigate,
                            "/",
                            close
                        )
                    }>Início</NavLink>
                <NavLink to="/catalog" className="headerside__nav-link" onClick={event =>
                        handleOverlayLink(
                            event,
                            navigate,
                            "/catalog",
                            close
                        )
                    }>Catálogo</NavLink>
                <button type="button" className="headerside__nav-link storefront-about-disabled" disabled>Sobre — em breve</button>
                {!isCheckingAuth && (isLoggedIn ? <button type="button" className="headerside__nav-link" onClick={onOpenAccount}><FiUser /> Minha conta</button> : <NavLink to="/sign" className="headerside__nav-link" onClick={event =>
                        handleOverlayLink(
                            event,
                            navigate,
                            "/sign",
                            close
                        )
                    }><FiUser /> Entrar</NavLink>)}
                <button type="button" className="header__nav-cart" onClick={onOpenSideBar}><FiShoppingBag /> Carrinho</button>
            </nav>
        </div>
    )
}
