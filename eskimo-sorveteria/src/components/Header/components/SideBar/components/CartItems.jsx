
import { useContext } from "react"
import CurrentCartContext from "../../../../../contexts/CurrentCartContext"
import eskimoLogo from "../../../../../images/eskimo-logo.png"

const formatMoney = (value) =>
    Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    })

export default function CartItems({ item }) {
    const {
        products,
        cartCalculation,
        cartLoading,
        removeFromCart,
        increaseQuantity,
        decreaseQuantity
    } = useContext(CurrentCartContext)

    const product = products.find(
        (product) => product._id === item.productId
    )

    const calculatedItem = cartCalculation?.items?.find(
        (calculated) =>
            String(calculated.product) === item.productId
    )

    const stock = Number(product?.stock ?? 0)

    const canIncrease =
        Boolean(product) &&
        Number.isFinite(stock) &&
        item.quantity < stock

    return (
        <div className="cartItem">

            <div className="cartItem__image-container">
                <img
                    className="cartItem__image"
                    src={product?.image?.url || eskimoLogo}
                    alt={product?.name || "Produto"}
                />
            </div>

            <div className="cartItem__info">

                <h3 className="cartItem__name">
                    {product?.name ||
                        calculatedItem?.name ||
                        "Produto indisponível"}
                </h3>

                <p className="cartItem__price">
                    {calculatedItem
                        ? formatMoney(calculatedItem.subtotal)
                        : cartLoading
                            ? "Calculando..."
                            : "Preço indisponível"}
                </p>

                {calculatedItem?.promotion && (
                    <p className="cartItem__promotion">
                        {calculatedItem.promotion.name}
                    </p>
                )}

                <div className="cartItem__selector">

                    <button
                        type="button"
                        className="cartItem__change cartItem--minus"
                        onClick={() =>
                            decreaseQuantity(item.productId)
                        }
                        aria-label="Diminuir quantidade"
                    >
                        -
                    </button>

                    <p className="cartItem__quantity">
                        {item.quantity}
                    </p>

                    <button
                        type="button"
                        className="cartItem__change cartItem--plus"
                        onClick={() =>
                            increaseQuantity(item.productId)
                        }
                        disabled={!canIncrease}
                        aria-label="Aumentar quantidade"
                    >
                        +
                    </button>

                </div>

            </div>

            <button
                type="button"
                className="cartItem__remove"
                onClick={() =>
                    removeFromCart(item.productId)
                }
            >
                Remover
            </button>

        </div>
    )
}
