import ProductList from "./components/ProductList/ProductList"

export default function Categories({
    groups,
    onOpen
}) {

    return (

        <div className="categories">

            {groups.map(group => (

                <ProductList
                    key={group.category}
                    category={group.category}
                    products={group.products}
                    onOpen={onOpen}
                />

            ))}

        </div>

    )
}
