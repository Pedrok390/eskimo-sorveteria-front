import usePopupHistory from "../../../../hooks/usePopupHistory"
import { useContext } from "react";
import CurrentCartContext from "../../../../contexts/CurrentCartContext";

export default function SideBar(props) {
    const {onCloseSideBar, children, variant } = props

    usePopupHistory(onCloseSideBar)

    function handleOverlayClick(event) {

        if (event.target === event.currentTarget) {
            onCloseSideBar();
        }
    }
    return (
        <>
            <div className="sidebar" onClick={handleOverlayClick}>
                <div className={`sidebar__container ${variant === "account" ? "sidebar__container--account" : ""}`}>
                    {children}
                </div>
            </div>
        </>
    )
}
