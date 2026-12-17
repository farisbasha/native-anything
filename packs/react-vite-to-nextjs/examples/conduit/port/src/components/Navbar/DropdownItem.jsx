import Link from "next/link";

function DropdownItem({ handler, icon, text, url }) {
  return (
    <Link
      className="dropdown-item"
      onClick={handler}
      href={url || "#"}
    >
      {icon && <i className={icon}></i>} {text}
    </Link>
  );
}
export default DropdownItem;
