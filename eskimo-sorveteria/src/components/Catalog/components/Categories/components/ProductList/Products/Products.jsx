import { useContext } from "react"

import cartIcon from "../../../../../../../images/cart-icon.png"
import eskimoLogo from "../../../../../../../images/eskimo-logo.png"

import CurrentCartContext from "../../../../../../../contexts/CurrentCartContext"

import ProductCard from "../../../../Popup/components/ProductCard"

export default function Product({
    product,
    onOpen
}) {

    const {
        addToCart
    } = useContext(CurrentCartContext)

    const productPopup = {

        children: (
            <ProductCard
                addToCart={addToCart}
                product={product}
            />
        )
    }

    return (

        <div className="product">

            <div className="product__image-container">

                <img
                    className="product__image"
                    src={product.image?.url || eskimoLogo}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                />

            </div>

            <div className="product__info">

                <p className="product__name">
                    {product.name}
                </p>

                <div className="product__price-container">

                    <p className="product__price">

                        {product.price.toLocaleString(
                            "pt-BR",
                            {
                                style: "currency",
                                currency: "BRL"
                            }
                        )}

                    </p>

                    <button
                        className="product__button"
                        type="button"
                        aria-label={
                            "Adicionar " +
                            product.name +
                            " ao carrinho"
                        }
                        onClick={() =>
                            onOpen(productPopup)
                        }
                    >

                        <img
                            src={cartIcon}
                            className="product__button-icon"
                            alt=""
                        />

                        <span className="product__button-label">
                            Adicionar ao Carrinho
                        </span>

                        <span
                            className="product__button-label--mobile"
                            aria-hidden="true"
                        >
                            Adicionar
                        </span>

                    </button>

                </div>

            </div>

        </div>

    )
}
