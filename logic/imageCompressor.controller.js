import { HuffmanEncoder } from './imageCompressor.model';

export class ImageCompressorController {
    constructor(model, view) {
        this.model = model;
        this.view = view;
        this.huffman = new HuffmanEncoder();
    }

    /**
     * Xử lý khi user chọn file
     */
    async handleFileChange(file) {
        console.log("handleFileChange called", file);

        if (!file || !file.type.startsWith("image/")) return;

        const reader = new FileReader();

        reader.onload = (event) => {
            console.log("FileReader onload");

            this.model.setFile(file, event.target.result);

            console.log("Model after setFile", this.model);

            this.view?.update?.(this.model);
        };

        reader.readAsDataURL(file);
    }

    /**
     * Xử lý nén ảnh với quality được chỉ định
     */
    async compress(quality) {
        if (!this.model.file) return;

        if (this.view && this.view.setLoading) {
            this.view.setLoading(true);
        }

        try {
            // Load image
            const img = await this.loadImage(this.model.file);

            // Create canvas và lấy image data
            const { canvas, imageData } = this.createCanvas(img);
            const data = imageData.data;

            // Lấy quantization matrices
            const qMatrix = this.model.getQuantizationMatrix(quality);
            const qMatrixChroma = qMatrix.map(row => row.map(v => Math.floor(v * 1.5)));

            // Process image blocks
            const { compressedBlocksY, compressedBlocksCb, compressedBlocksCr } =
                this.processImageBlocks(canvas, data, qMatrix, qMatrixChroma);

            // Huffman encoding (tính toán compression size)
            this.performHuffmanEncoding(compressedBlocksY, compressedBlocksCb, compressedBlocksCr);

            // Reconstruct image
            const outputBlob = await this.reconstructImage(
                canvas,
                compressedBlocksY,
                compressedBlocksCb,
                compressedBlocksCr,
                qMatrix,
                qMatrixChroma,
                quality
            );

            // Update model với kết quả
            this.model.setOutput(URL.createObjectURL(outputBlob), outputBlob.size);

            if (this.view && this.view.updateUI) {
                this.view.updateUI(this.model);
            }

        } catch (error) {
            console.error('Compression error:', error);
            alert('Lỗi khi nén ảnh!');
        }

        if (this.view && this.view.setLoading) {
            this.view.setLoading(false);
        }
    }

    /**
     * Load image từ file
     */
    loadImage(file) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            const reader = new FileReader();

            reader.onload = (e) => {
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    /**
     * Tạo canvas và lấy image data
     */
    createCanvas(img) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        return { canvas, imageData };
    }

    /**
     * Xử lý image thành các blocks 8x8 và áp dụng DCT + Quantization
     */
    processImageBlocks(canvas, data, qMatrix, qMatrixChroma) {
        const compressedBlocksY = [];
        const compressedBlocksCb = [];
        const compressedBlocksCr = [];

        for (let y = 0; y < canvas.height; y += 8) {
            for (let x = 0; x < canvas.width; x += 8) {
                // Extract 8x8 blocks cho Y, Cb, Cr
                const { blockY, blockCb, blockCr } = this.extractBlock(
                    canvas, data, x, y
                );

                // DCT -> Quantize -> Zigzag cho mỗi channel
                compressedBlocksY.push(this.processChannel(blockY, qMatrix));
                compressedBlocksCb.push(this.processChannel(blockCb, qMatrixChroma));
                compressedBlocksCr.push(this.processChannel(blockCr, qMatrixChroma));
            }
        }

        return { compressedBlocksY, compressedBlocksCb, compressedBlocksCr };
    }

    /**
     * Extract một block 8x8 từ vị trí (x, y)
     */
    extractBlock(canvas, data, x, y) {
        const blockY = Array(8).fill(0).map(() => Array(8).fill(0));
        const blockCb = Array(8).fill(0).map(() => Array(8).fill(0));
        const blockCr = Array(8).fill(0).map(() => Array(8).fill(0));

        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                if (y + i < canvas.height && x + j < canvas.width) {
                    const idx = ((y + i) * canvas.width + (x + j)) * 4;
                    const [yVal, cbVal, crVal] = this.model.rgbToYCbCr(
                        data[idx], data[idx + 1], data[idx + 2]
                    );
                    blockY[i][j] = yVal - 128;
                    blockCb[i][j] = cbVal - 128;
                    blockCr[i][j] = crVal - 128;
                }
            }
        }

        return { blockY, blockCb, blockCr };
    }

    /**
     * Xử lý một channel: DCT -> Quantize -> Zigzag
     */
    processChannel(block, qMatrix) {
        const dctBlock = this.model.dct2d(block);
        const quantized = this.model.quantize(dctBlock, qMatrix);
        return this.model.zigzagScan(quantized);
    }

    /**
     * Thực hiện Huffman encoding và tính compression size
     */
    performHuffmanEncoding(compressedBlocksY, compressedBlocksCb, compressedBlocksCr) {
        // Build frequency tables
        const freqY = this.huffman.buildFreqTable(compressedBlocksY);
        const freqCb = this.huffman.buildFreqTable(compressedBlocksCb);
        const freqCr = this.huffman.buildFreqTable(compressedBlocksCr);

        // Build Huffman trees
        const huffmanTreeY = this.huffman.buildHuffmanTree(freqY);
        const huffmanTreeCb = this.huffman.buildHuffmanTree(freqCb);
        const huffmanTreeCr = this.huffman.buildHuffmanTree(freqCr);

        // Generate codes
        const huffmanCodesY = this.huffman.generateHuffmanCodes(huffmanTreeY);
        const huffmanCodesCb = this.huffman.generateHuffmanCodes(huffmanTreeCb);
        const huffmanCodesCr = this.huffman.generateHuffmanCodes(huffmanTreeCr);

        // Encode data (chỉ để tính size, không lưu trữ)
        let totalBits = 0;

        compressedBlocksY.flat().forEach(val => {
            totalBits += (huffmanCodesY[val] || '0').length;
        });
        compressedBlocksCb.flat().forEach(val => {
            totalBits += (huffmanCodesCb[val] || '0').length;
        });
        compressedBlocksCr.flat().forEach(val => {
            totalBits += (huffmanCodesCr[val] || '0').length;
        });

        return Math.ceil(totalBits / 8);
    }

    /**
     * Tái tạo ảnh từ compressed blocks
     */
    async reconstructImage(canvas, compressedBlocksY, compressedBlocksCb,
        compressedBlocksCr, qMatrix, qMatrixChroma, quality) {
        const outputCanvas = document.createElement('canvas');
        const outputCtx = outputCanvas.getContext('2d');
        outputCanvas.width = canvas.width;
        outputCanvas.height = canvas.height;
        const outputData = outputCtx.createImageData(canvas.width, canvas.height);

        let blockIdx = 0;
        for (let y = 0; y < canvas.height; y += 8) {
            for (let x = 0; x < canvas.width; x += 8) {
                // Reverse zigzag cho mỗi channel
                const blockY = this.model.reverseZigzag(compressedBlocksY[blockIdx]);
                const blockCb = this.model.reverseZigzag(compressedBlocksCb[blockIdx]);
                const blockCr = this.model.reverseZigzag(compressedBlocksCr[blockIdx]);
                blockIdx++;

                // Dequantize -> IDCT cho mỗi channel
                const spatialY = this.model.idct2d(this.model.dequantize(blockY, qMatrix));
                const spatialCb = this.model.idct2d(this.model.dequantize(blockCb, qMatrixChroma));
                const spatialCr = this.model.idct2d(this.model.dequantize(blockCr, qMatrixChroma));

                // Write back to canvas với RGB conversion
                this.writeBlockToCanvas(
                    outputData, canvas, x, y, spatialY, spatialCb, spatialCr
                );
            }
        }

        outputCtx.putImageData(outputData, 0, 0);

        // Convert canvas to blob
        return new Promise(resolve => {
            outputCanvas.toBlob(resolve, 'image/jpeg', quality / 100);
        });
    }

    /**
     * Ghi một block đã xử lý vào canvas
     */
    writeBlockToCanvas(outputData, canvas, x, y, spatialY, spatialCb, spatialCr) {
        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                if (y + i < canvas.height && x + j < canvas.width) {
                    const idx = ((y + i) * canvas.width + (x + j)) * 4;
                    const yVal = spatialY[i][j] + 128;
                    const cbVal = spatialCb[i][j] + 128;
                    const crVal = spatialCr[i][j] + 128;

                    const [r, g, b] = this.model.ycbcrToRgb(yVal, cbVal, crVal);
                    outputData.data[idx] = r;
                    outputData.data[idx + 1] = g;
                    outputData.data[idx + 2] = b;
                    outputData.data[idx + 3] = 255;
                }
            }
        }
    }
}