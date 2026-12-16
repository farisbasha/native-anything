import { Routes, Route } from 'react-router-dom';
export function Legacy() {
  return (
    <Routes>
      <Route path="/old" element={<Old />} />
      <Route path="/shop" element={<Shop />}>
        <Route index element={<ShopHome />} />
        <Route path="cart" element={<Cart />} />
      </Route>
    </Routes>
  );
}
