
import FoodList from "../components/FoodList";

function Menu({ cart, setCart }) {
  return (
    <main className="menu-page">
      <section className="menu-section">
        <p className="section-tag">EXPLORE OUR MENU</p>
        <h2>Our Delicious Menu</h2>

        <FoodList
          cart={cart}
          setCart={setCart}
        />
      </section>
    </main>
  );
}

export default Menu;
