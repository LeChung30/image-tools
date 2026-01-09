import Navbar from "@/components/Navbar";
import styles from "@/styles/tools.module.css";
// Giả sử bạn cũng đã tách phần danh sách Card ra một component khác
import ToolGrid from "@/components/ToolGrid"; 

export default function HomePage() {
  return (
    <div>
      <main className={styles.mainContent}>
        <header className={styles.hero}>
          <h1>Online Image Tools</h1>
          <p>Free, fast and secure.</p>
        </header>

        {/* 2. Nội dung trang */}
        <ToolGrid /> 
      </main>
    </div>
  );
}