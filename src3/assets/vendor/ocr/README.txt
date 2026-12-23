Reads the words in scanned pages for PDFDraft ("Read scans"), in the browser. Files as published on npm, only renamed:
tesseract.min.mjs, worker.mjs   tesseract.js 7.0.0 (Apache License 2.0)
core.mjs                        tesseract.js-core 6.1.2, tesseract-core-simd-lstm.wasm.js: Tesseract OCR and Leptonica (Apache License 2.0, BSD 2-Clause)
ara / eng .traineddata.gz       Tesseract's own data (tessdata, 4.0.0 best_int), Apache License 2.0, from @tesseract.js-data/ara and /eng 1.0.0
The .mjs ending keeps the file names stable: protect.py adds a fingerprint to every .js name, and these load each other by name.
