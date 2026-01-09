import Navbar from "@/components/Navbar"; // Thêm dòng này

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {/* Thay thế toàn bộ thẻ <header> cũ bằng Navbar của bạn */}
        <Navbar /> 

        <main style={styles.main}>{children}</main>

        <footer style={styles.footer}>
          © {new Date().getFullYear()} DevTools Online
        </footer>
      </body>
    </html>
  );
}

const styles = {
  header: {
    padding: "16px 24px",
    borderBottom: "1px solid #eee",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logo: {
    fontWeight: "bold",
    fontSize: 20,
    textDecoration: "none",
    color: "#000",
  },
  link: {
    marginLeft: 16,
    textDecoration: "none",
    color: "#333",
  },
  main: {
    minHeight: "80vh",
    padding: "24px",
  },
  footer: {
    borderTop: "1px solid #eee",
    padding: 16,
    textAlign: "center",
    fontSize: 14,
    color: "#666",
  },
};
