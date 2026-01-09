"use client";
import { useEffect, useRef, useState } from "react";
import styles from "@/styles/imageCompressor.module.css";
import { ImageCompressorModel } from "@/logic/imageCompressor.model";
import { ImageCompressorController } from "@/logic/imageCompressor.controller";

export default function ImageCompressorUI() {
    const [model, setModel] = useState({});
    const [quality, setQuality] = useState(75);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const controllerRef = useRef(null);
    const lastCompressedQuality = useRef(null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        const m = new ImageCompressorModel();
        const view = {
            update: (data) => setModel({ ...data }),
            updateUI: (data) => setModel({ ...data }),
            setLoading: (val) => setLoading(val),
        };
        controllerRef.current = new ImageCompressorController(m, view);
    }, []);

    const detectFileFormat = async (file) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const arr = new Uint8Array(e.target.result);
                let format = {
                    type: 'unknown',
                    mimeType: file.type || 'application/octet-stream',
                    needsConversion: false
                };

                if (arr[0] === 0xFF && arr[1] === 0xD8 && arr[2] === 0xFF) {
                    format = { type: 'jpeg', mimeType: 'image/jpeg', needsConversion: false };
                }
                else if (arr[0] === 0x89 && arr[1] === 0x50 && arr[2] === 0x4E && arr[3] === 0x47) {
                    format = { type: 'png', mimeType: 'image/png', needsConversion: false };
                }
                else if (arr[0] === 0x52 && arr[1] === 0x49 && arr[2] === 0x46 && arr[3] === 0x46 &&
                    arr[8] === 0x57 && arr[9] === 0x45 && arr[10] === 0x42 && arr[11] === 0x50) {
                    format = { type: 'webp', mimeType: 'image/webp', needsConversion: false };
                }
                else if (arr[0] === 0x47 && arr[1] === 0x49 && arr[2] === 0x46 && arr[3] === 0x38) {
                    format = { type: 'gif', mimeType: 'image/gif', needsConversion: false };
                }
                else if (arr.length > 12) {
                    const ftypCheck = String.fromCharCode(arr[4], arr[5], arr[6], arr[7]);
                    const brandCheck = String.fromCharCode(arr[8], arr[9], arr[10], arr[11]);

                    if (ftypCheck === 'ftyp' &&
                        (brandCheck === 'heic' || brandCheck === 'heix' ||
                            brandCheck === 'hevc' || brandCheck === 'hevx' ||
                            brandCheck === 'mif1' || brandCheck === 'msf1')) {
                        format = { type: 'heic', mimeType: 'image/heic', needsConversion: true };
                    }
                }

                resolve(format);
            };

            reader.onerror = () => {
                resolve({ type: 'unknown', mimeType: file.type, needsConversion: false });
            };

            reader.readAsArrayBuffer(file.slice(0, 12));
        });
    };

    const processFile = async (file) => {
        if (!file) return;

        setError(null);
        setLoading(true);

        try {
            const detectedFormat = await detectFileFormat(file);

            if (detectedFormat.needsConversion) {
                try {
                    const heic2any = (await import("heic2any")).default;
                    const convertedBlob = await heic2any({
                        blob: file,
                        toType: "image/jpeg",
                        quality: 0.9
                    });

                    const blobResult = Array.isArray(convertedBlob)
                        ? convertedBlob[0]
                        : convertedBlob;

                    const newFileName = file.name.replace(/\.(heic|heif)$/i, ".jpg");
                    file = new File([blobResult], newFileName, { type: "image/jpeg" });
                } catch (conversionError) {
                    if (conversionError.message?.includes("Cannot find module")) {
                        throw new Error("Thư viện heic2any chưa được cài đặt. Chạy: npm install heic2any");
                    }
                    throw new Error(`Không thể chuyển đổi file HEIC: ${conversionError.message}`);
                }
            }

            lastCompressedQuality.current = null;
            await controllerRef.current.handleFileChange(file);

        } catch (error) {
            setError(error.message || "Không thể xử lý file này");
            setModel({});
            lastCompressedQuality.current = null;
        } finally {
            setLoading(false);
        }
    };

    const onFileChange = async (e) => {
        const file = e.target.files?.[0];
        await processFile(file);
        e.target.value = '';
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = async (e) => {
        e.preventDefault();
        setIsDragging(false);

        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
            await processFile(file);
        }
    };

    const handleCompress = () => {
        if (!controllerRef.current || !model.file) return;
        if (quality === lastCompressedQuality.current) return;

        controllerRef.current.compress(quality);
        lastCompressedQuality.current = quality;
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1 className={styles.title}>
                    <span className={styles.titleIcon}>🎨</span>
                    Image Compressor
                </h1>
                <p className={styles.subtitle}>
                    Nén ảnh chất lượng cao với thuật toán JPEG tùy chỉnh
                </p>
            </div>

            <div
                className={`${styles.uploadBox} ${isDragging ? styles.dragging : ''} ${loading ? styles.loading : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => !loading && fileInputRef.current?.click()}
            >
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                    onChange={onFileChange}
                    className={styles.fileInput}
                    disabled={loading}
                    style={{ pointerEvents: 'auto' }}
                />

                <div className={styles.uploadContent} styles={{ pointerEvents: 'none'}}>
                    {loading ? (
                        <>
                            <div className={styles.spinner}></div>
                            <p className={styles.uploadText}>Đang xử lý file...</p>
                        </>
                    ) : (
                        <>
                            <svg className={styles.uploadIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                            </svg>
                            <p className={styles.uploadText}>
                                <span className={styles.uploadTextBold}>Kéo thả file vào đây</span>
                                <span className={styles.uploadTextNormal}> hoặc click để chọn</span>
                            </p>
                            <p className={styles.uploadHint}>
                                Hỗ trợ: JPG, PNG, WebP, HEIC/HEIF • Tối đa 50MB
                            </p>
                        </>
                    )}
                </div>
            </div>

            {error && (
                <div className={styles.errorBox}>
                    <svg className={styles.errorIcon} viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
                    </svg>
                    <div>
                        <p className={styles.errorTitle}>Có lỗi xảy ra</p>
                        <p className={styles.errorMessage}>{error}</p>
                    </div>
                </div>
            )}

            {model.file && (
                <div className={styles.controls}>
                    <div className={styles.controlsHeader}>
                        <span className={styles.controlsLabel}>Chất lượng nén</span>
                        <span className={styles.controlsValue}>{quality}%</span>
                    </div>

                    <div className={styles.sliderContainer}>
                        <span className={styles.sliderMark}>1%</span>
                        <input
                            type="range"
                            min="1"
                            max="100"
                            value={quality}
                            className={styles.slider}
                            onChange={(e) => setQuality(parseInt(e.target.value))}
                            onMouseUp={handleCompress}
                            onTouchEnd={handleCompress}
                            disabled={loading}
                            style={{
                                background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${quality}%, #e2e8f0 ${quality}%, #e2e8f0 100%)`
                            }}
                        />
                        <span className={styles.sliderMark}>100%</span>
                    </div>

                    <button
                        className={styles.compressButton}
                        onClick={handleCompress}
                        disabled={loading || quality === lastCompressedQuality.current}
                    >
                        {loading ? (
                            <>
                                <div className={styles.buttonSpinner}></div>
                                Đang nén...
                            </>
                        ) : quality === lastCompressedQuality.current ? (
                            <>
                                <svg className={styles.buttonIcon} viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                                </svg>
                                Đã nén xong
                            </>
                        ) : (
                            <>
                                <svg className={styles.buttonIcon} viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z" />
                                </svg>
                                Nén ảnh ngay
                            </>
                        )}
                    </button>
                </div>
            )}

            {model.preview && (
                <div className={styles.workspace}>
                    <div className={styles.comparisonCard}>
                        <div className={styles.cardHeader}>
                            <h3 className={styles.cardTitle}>Ảnh gốc</h3>
                            <span className={styles.cardBadge}>Original</span>
                        </div>
                        <div className={styles.imageWrapper}>
                            <img src={model.preview} className={styles.image} alt="Original" />
                        </div>
                        <div className={styles.cardFooter}>
                            <div className={styles.fileInfo}>
                                <svg className={styles.fileIcon} viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11z" />
                                </svg>
                                <span className={styles.fileSize}>
                                    {(model.originalSize / 1024).toFixed(2)} KB
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className={styles.comparisonCard}>
                        <div className={styles.cardHeader}>
                            <h3 className={styles.cardTitle}>Ảnh đã nén</h3>
                            {model.output && (
                                <span className={styles.cardBadgeSuccess}>
                                    {((1 - model.compressedSize / model.originalSize) * 100).toFixed(0)}%
                                </span>
                            )}
                        </div>
                        <div className={styles.imageWrapper}>
                            {model.output ? (
                                <img src={model.output} className={styles.image} alt="Result" />
                            ) : (
                                <div className={styles.placeholder}>
                                    <svg className={styles.placeholderIcon} viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
                                    </svg>
                                    <span className={styles.placeholderText}>
                                        {loading ? "Đang xử lý..." : "Chờ nén..."}
                                    </span>
                                </div>
                            )}
                        </div>
                        <div className={styles.cardFooter}>
                            {model.output ? (
                                <>
                                    <div className={styles.fileInfo}>
                                        <svg className={styles.fileIcon} viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11z" />
                                        </svg>
                                        <span className={styles.fileSize}>
                                            {(model.compressedSize / 1024).toFixed(2)} KB
                                        </span>
                                    </div>
                                    <a
                                        href={model.output}
                                        download="compressed.jpg"
                                        className={styles.downloadButton}
                                    >
                                        <svg className={styles.downloadIcon} viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z" />
                                        </svg>
                                        Tải xuống
                                    </a>
                                </>
                            ) : null}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}