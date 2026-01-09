import Link from "next/link";
import styles from "@/styles/tools.module.css";

// ✅ BẮT BUỘC: Phải có "export default"
export default function ToolGrid() {
  const tools = [
    {
      title: "Image Compress",
      desc: "Nén ảnh JPEG/PNG cực nhanh.",
      href: "/tools/image-compress",
      icon: "🗜️",
    }
  ];

  return (
    <div className={styles.grid}>
      {tools.map((tool) => (
        <Link key={tool.title} href={tool.href} className={styles.card}>
          <span style={{fontSize: '40px'}}>{tool.icon}</span>
          <h3>{tool.title}</h3>
          <p>{tool.desc}</p>
        </Link>
      ))}
    </div>
  );
}