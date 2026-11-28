
import { useContext } from "react"

import cartIcon from "../../../../../images/cart-icon.png"
import eskimoLogo from "../../../../../images/eskimo-logo.png"
import CurrentCartContext from "../../../../../contexts/CurrentCartContext"

export default function ProductCard({ product }) {
    const {
        cart,
        addToCart,
        productQuantity,
        setProductQuantity
    } = useContext(CurrentCartContext)

    const existingQuantity = cart.find(
        (item) => item.productId === product._id
    )?.quantity || 0

    const availableToAdd = Math.max(
        0,
        Number(product.stock || 0) - existingQuantity
    )

    const canAdd =
        availableToAdd > 0 &&
        productQuantity >= 1 &&
        productQuantity <= availableToAdd

    const allergens = product.allergy || []

    return (
        <div className="product-card">

            <div className="product-card__image-container">
                <img
                    className="product-card__image"
                    src={product.image?.url || eskimoLogo}
                    alt={product.name}
                />
            </div>

            <div className="product-card__info">

                <h2 className="product-card__title">
                    {product.name}
                </h2>

                <p className="product-card__description">
                    {product.description}
                </p>

                <p className="product-card__ingredients">
                    Ingredientes: {product.ingredients}
                </p>

                <p className="product-card__allergy">
                    Alérgicos: {
                        allergens.length > 0
                            ? allergens.join(", ")
                            : "Não informado"
                    }
                </p>

            </div>

            <div className="product-card__container">

                <div className="product-card__selector">

                    <button
                        type="button"
                        className="product-card__change product-card--minus"
                        onClick={() =>
                            setProductQuantity((quantity) =>
                                Math.max(1, quantity - 1)
                            )
                        }
                        disabled={productQuantity <= 1}
                    >
                        -
                    </button>

                    <p className="product-card__quantity">
                        {productQuantity}
                    </p>

                    <button
                        type="button"
                        className="product-card__change product-card--plus"
                        onClick={() =>
                            setProductQuantity((quantity) =>
                                Math.min(
                                    availableToAdd,
                                    quantity + 1
                                )
                            )
                        }
                        disabled={productQuantity >= availableToAdd}
                    >
                        +
                    </button>

                </div>

                <button
                    type="button"
                    className="product-card__button"
                    disabled={!canAdd}
                    onClick={() =>
                        addToCart(product, productQuantity)
                    }
                >
                    <img
                        src={cartIcon}
                        className="product-card__button-icon"
                        alt=""
                    />
                    Adicionar ao Carrinho
                </button>

            </div>

            {availableToAdd === 0 && (
                <p className="product-card__stock">
                    Quantidade máxima disponível já adicionada.
                </p>
            )}

        </div>
    )
}
