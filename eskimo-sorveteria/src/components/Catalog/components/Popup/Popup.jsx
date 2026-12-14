import usePopupHistory from "../../../../hooks/usePopupHistory"

export default function Popup(props) {

    const {
        onClose,
        canClose = true,
        containerClassName = ""
    } = props

    const {
        title,
        children
    } = props.popup

    usePopupHistory(
        onClose,
        canClose
    )

    function handleClose() {

        if (!canClose) {

            return
        }

        onClose()
    }

    function handleOverlayClick(event) {

        if (
            event.target === event.currentTarget
        ) {

            handleClose()
        }
    }

    return (

        <div
            className="popup"
            onClick={handleOverlayClick}
        >

            <div
                className={
                    "popup__container" +
                    (
                        containerClassName
                            ? " " + containerClassName
                            : ""
                    )
                }
            >

                {title && (

                    <h2 className="popup__title">
                        {title}
                    </h2>

                )}

                <button
                    className="popup__close"
                    type="button"
                    aria-label="Fechar"
                    onClick={handleClose}
                    disabled={!canClose}
                >
                    X
                </button>

                {children}

            </div>

        </div>

    )
}
