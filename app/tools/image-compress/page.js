"use client";
import ImageCompressorUI from "@/components/ImageCompressor/UI"; // Tách phần nén ảnh ra đây

export default function CompressPage() {
  return (
    <div>
      <main style={{ padding: '20px' }}>
        {/* Nội dung công cụ nén ảnh tự động hiện bên dưới */}
        <ImageCompressorUI />
      </main>
    </div>
  );
}