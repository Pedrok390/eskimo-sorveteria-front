import { Link } from "react-router-dom"
import heroImg from "../../../../images/jose.png"
import { FiArrowRight, FiMapPin } from "react-icons/fi"

export default function Hero() {
    return (
        <section className="hero" aria-labelledby="home-hero-title">
            <div className="hero__container">
                <p className="hero__badge"><span aria-hidden="true" /> ESKIMÓ • CAMPINHO</p>
                <h1 id="home-hero-title" className="hero__title">Mais sabor.<br />Mais momentos <em>gelados.</em></h1>
                <p className="hero__description">Encontre seus sorvetes, picolés e sobremesas favoritos e faça seu pedido sem sair de casa.</p>
                <div className="hero__button-container">
                    <Link to="/catalog" className="hero__button-catalog">Explorar catálogo <FiArrowRight aria-hidden="true" /></Link>
                    <a href="https://www.google.com/maps/search/?api=1&query=Eskim%C3%B3+Sorveteria+Estrada+do+Campinho+2585+Rio+de+Janeiro" target="_blank" rel="noopener noreferrer" className="hero__button-location"><FiMapPin aria-hidden="true" /> Como chegar</a>
                </div>
            </div>
            <div className="storefront-hero__visual"><div className="storefront-hero__halo" aria-hidden="true" /><img className="hero__image" src={heroImg} alt="Imagem da campanha Eskimó" fetchPriority="high" /></div>
        </section>
    )
}
