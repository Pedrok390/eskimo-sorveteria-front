import Hero from "./components/Hero/Hero.jsx"
import { FiGrid, FiShoppingBag, FiCreditCard } from "react-icons/fi"

const steps = [
    [FiGrid, "Escolha seus favoritos", "Explore sorvetes, picolés e sobremesas no catálogo."],
    [FiShoppingBag, "Monte seu carrinho", "Confira os produtos e as quantidades do seu pedido."],
    [FiCreditCard, "Finalize seu pedido", "Entre na sua conta e confira as opções disponíveis no checkout."]
]

export default function Main() {
    return (
        <main className="main storefront-home">
            <Hero />
            <section className="storefront-home__guide" aria-labelledby="storefront-guide-title">
                <div className="storefront-home__guide-heading"><span>SIMPLIFIQUE SEU PEDIDO</span><h2 id="storefront-guide-title">Seu momento Eskimó começa aqui.</h2></div>
                <div className="storefront-home__steps">
                    {steps.map(([Icon, title, description], index) => (
                        <article className="storefront-home__step" key={title}><span className="storefront-home__step-icon"><Icon aria-hidden="true" /></span><div><small>0{index + 1}</small><h3>{title}</h3><p>{description}</p></div></article>
                    ))}
                </div>
            </section>
        </main>
    )
}
