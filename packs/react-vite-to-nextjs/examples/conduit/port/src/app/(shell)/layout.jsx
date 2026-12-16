import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";

// The original's `<Route element={<App />}>`: a layout route without a path of its own becomes a route group.
export default function ShellLayout({ children }) {
  return (
    <>
      <header>
        <Navbar />
      </header>
      <main>{children}</main>
      <footer>
        <Footer />
      </footer>
    </>
  );
}
