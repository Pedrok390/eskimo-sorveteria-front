
import {
    IoQrCodeOutline,
    IoCardOutline
} from "react-icons/io5"

// Métodos suportados pela interface.
// A disponibilidade de cada um será
// controlada futuramente pelo Management.
const PAYMENT_OPTIONS = [
    {
        id: "pix",
        name: "Pix",
        description: "Pague com QR Code ou Pix Copia e Cola.",
        Icon: IoQrCodeOutline
    },
    {
        id: "credit",
        name: "Cartão de crédito",
        description: "Pagamento com cartão de crédito.",
        Icon: IoCardOutline
    },
    {
        id: "debit",
        name: "Cartão de débito",
        description: "Pagamento com cartão de débito.",
        Icon: IoCardOutline
    }
]

export default function PaymentMethods({
    enabledMethods = [""],
    value,
    onChange
}) {
    const availableMethods = PAYMENT_OPTIONS.filter(
        (method) => enabledMethods.includes(method.id)
    )

    if (availableMethods.length === 0) {
        return (
            <p className="checkout__error">
                Nenhuma forma de pagamento disponível.
            </p>
        )
    }

    return (
        <fieldset className="checkout-payment">

            <div className="checkout-payment__options">

                {availableMethods.map((method) => {
                    const Icon = method.Icon
                    const selected = value === method.id

                    return (
                        <label
                            key={method.id}
                            className={
                                "checkout-payment__option" +
                                (selected
                                    ? " checkout-payment__option--selected"
                                    : "")
                            }
                        >
                            <input
                                className="checkout-payment__radio"
                                type="radio"
                                name="paymentMethod"
                                value={method.id}
                                checked={selected}
                                onChange={() => onChange(method.id)}
                            />

                            <div className="checkout-payment__icon">
                                <Icon />
                            </div>

                            <div className="checkout-payment__info">
                                <strong className="checkout-payment__name">
                                    {method.name}
                                </strong>

                                <p className="checkout-payment__description">
                                    {method.description}
                                </p>
                            </div>
                        </label>
                    )
                })}

            </div>

        </fieldset>
    )
}
