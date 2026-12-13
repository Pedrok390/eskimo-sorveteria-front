
import { getOnlineStorePresentation } from
    "../../utils/onlineStoreStatus"

export default function OnlineStoreStatus({

    state,

    compact = false

}) {

    const presentation =
        getOnlineStorePresentation(state)

    return (

        <div

            className={

                "online-store-status" +

                " online-store-status--" +

                presentation.tone +

                (
                    compact
                        ? " online-store-status--compact"
                        : ""
                )
            }

            role="status"

            aria-live="polite"

        >

            <div className="online-store-status__content">

                <span

                    className="online-store-status__dot"

                    aria-hidden="true"

                />

                <div className="online-store-status__text">

                    <strong>

                        {presentation.title}

                    </strong>

                    {presentation.description && (

                        <span>

                            {presentation.description}

                        </span>
                    )}

                </div>

            </div>

        </div>
    )
}
