import Carousel from "../Carousel/Carousel";
import image1Mobile from "../../assets/hero-mobile-1.png";
import image2Mobile from "../../assets/hero-mobile-2.png";
import image3Mobile from "../../assets/hero-mobile-3.png";
import image1Desktop from "../../assets/hero-1.png";
import image2Desktop from "../../assets/hero-2.png";
import image3Desktop from "../../assets/hero-3.png";

export function Hero() {
    const images = [
        { srcMobile: image1Mobile.src, srcDesktop: image1Desktop.src },
        { srcMobile: image2Mobile.src, srcDesktop: image2Desktop.src },
        { srcMobile: image3Mobile.src, srcDesktop: image3Desktop.src },
    ];
    return <Carousel images={images} />;
}
