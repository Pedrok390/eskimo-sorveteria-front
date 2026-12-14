import Product from "./Products/Products"

export default function ProductList({
    category,
    products,
    onOpen
}) {

    if (!products.length) {

        return null
    }

    return (

        <section className="product__list">

            <h3 className="product__list-title">
                {category}
            </h3>

            <div className="product__list-container">

                {products.map(product => (

                    <Product
                        key={product._id}
                        product={product}
                        onOpen={onOpen}
                    />

                ))}

            </div>

        </section>

    )
}
