import Link from "next/link";
import styles from "./Navbar.module.css";

export default function Navbar({ activeTab }) {
  const menuItems = [
    { id: "compress", label: "🗜️ Image Compress", href: "/tools/image-compress" },
    { id: "resize", label: "📐 Image Resize", href: "#", disabled: true },
    { id: "crop", label: "✂️ Image Crop", href: "#", disabled: true },
    { id: "json", label: "{} JSON Formatter", href: "#", disabled: true },
  ];

  return (
    <nav className={styles.navbar}>
      <div className={styles.navLogo}>
        <Link href="/">DevTools</Link>
      </div>
      <div className={styles.navLinks}>
        {menuItems.map((item) => (
          item.disabled ? (
            <span key={item.id} className={styles.navItemDisabled}>{item.label}</span>
          ) : (
            <Link 
              key={item.id} 
              href={item.href}
              className={activeTab === item.id ? styles.navItemActive : styles.navItem}
            >
              {item.label}
            </Link>
          )
        ))}
      </div>
    </nav>
  );
}