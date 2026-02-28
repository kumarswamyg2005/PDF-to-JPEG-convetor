import React, { useState, useRef, ChangeEvent } from 'react';
import { UploadCloud, FileText, Image as ImageIcon, Download, Settings, Loader2 } from 'lucide-react';
import { pdfjsLib } from './lib/pdfWorker';
import JSZip from 'jszip';

interface ProcessedImage {
  url: string;
  pageNumber: number;
}

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [quality, setQuality] = useState(0.8);
  const [progress, setProgress] = useState(0);
  const [processedImages, setProcessedImages] = useState<ProcessedImage[]>([]);
  const [downloadReady, setDownloadReady] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
      setProcessedImages([]);
      setDownloadReady(false);
      setProgress(0);
      try {
        const arrayBuffer = await selectedFile.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        setPdfDoc(doc);
      } catch (error) {
        console.error("Error loading PDF:", error);
        alert("Could not load the PDF document.");
      }
    } else if (selectedFile) {
      alert("Please select a valid PDF file.");
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.type === 'application/pdf') {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(droppedFile);
      if (fileInputRef.current) {
        fileInputRef.current.files = dataTransfer.files;
        handleFileChange({ target: fileInputRef.current } as any);
      }
    } else if (droppedFile) {
      alert("Please select a valid PDF file.");
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const processPDF = async () => {
    if (!pdfDoc) return;
    
    setIsProcessing(true);
    setProcessedImages([]);
    setDownloadReady(false);
    
    const numPages = pdfDoc.numPages;
    const images: ProcessedImage[] = [];
    
    for (let i = 1; i <= numPages; i++) {
        try {
            const page = await pdfDoc.getPage(i);
            const viewport = page.getViewport({ scale: 2.0 }); // Higher scale for better quality
            
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            
            if (!context) continue;
            
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            
            // Fill white background (PDFs are often transparent)
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            
            const renderContext = {
                canvasContext: context,
                viewport: viewport,
            };
            
            await page.render(renderContext).promise;
            
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            images.push({ url: dataUrl, pageNumber: i });
            
            setProgress(Math.round((i / numPages) * 100));
        } catch (error) {
            console.error(`Error rendering page ${i}:`, error);
        }
    }
    
    setProcessedImages(images);
    setDownloadReady(true);
    setIsProcessing(false);
  };

  const downloadImages = async () => {
    if (processedImages.length === 0) return;
    
    if (processedImages.length === 1) {
       // Single page download
       const link = document.createElement('a');
       link.href = processedImages[0].url;
       link.download = `${file?.name.replace('.pdf', '')}_page_1.jpg`;
       document.body.appendChild(link);
       link.click();
       document.body.removeChild(link);
    } else {
       // Generate ZIP
       const zip = new JSZip();
       const folderName = file?.name.replace('.pdf', '') || 'pdf_images';
       const imgFolder = zip.folder(folderName);
       
       processedImages.forEach((img) => {
           // Extract base64 part
           const base64Data = img.url.split(',')[1];
           imgFolder?.file(`page_${img.pageNumber}.jpg`, base64Data, {base64: true});
       });
       
       const content = await zip.generateAsync({type: 'blob'});
       const link = document.createElement('a');
       link.href = URL.createObjectURL(content);
       link.download = `${folderName}.zip`;
       document.body.appendChild(link);
       link.click();
       document.body.removeChild(link);
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1 className="header-title">PDF to JPEG</h1>
        <p className="header-subtitle">Secure, local, lightning-fast document conversion</p>
      </header>

      <main className="glass-panel">
        {!file ? (
          <div 
            className="dropzone"
            onDrop={handleDrop}
            onDragOver={handleDragOver}
          >
            <UploadCloud className="dropzone-icon" />
            <h2 className="dropzone-title">Drag & Drop your PDF here</h2>
            <p className="dropzone-text">or click to browse from your device</p>
            <input 
              type="file" 
              accept=".pdf" 
              className="file-input" 
              onChange={handleFileChange}
              ref={fileInputRef}
            />
          </div>
        ) : (
           <div className="workspace">
             <div className="preview-section">
                <div className="preview-header">
                   <div className="preview-title">
                     <FileText size={24} color="#6366f1" />
                     Document Details
                   </div>
                   <span className="file-name-badge">{file.name}</span>
                </div>
                
                <div className="control-group" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    {pdfDoc ? (
                        <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '3rem', fontWeight: 700, color: '#f8fafc', marginBottom: '0.5rem' }}>
                                {pdfDoc.numPages}
                            </div>
                            <div style={{ color: '#94a3b8', fontSize: '1.1rem' }}>Pages detected</div>
                            {downloadReady && (
                                <div className="pages-grid">
                                    {processedImages.slice(0, 3).map((img) => (
                                        <div key={img.pageNumber} className="page-thumbnail">
                                            <img src={img.url} alt={`Page ${img.pageNumber}`} style={{ width: '100%', borderRadius: '4px' }} />
                                            <span className="page-number">P: {img.pageNumber}</span>
                                        </div>
                                    ))}
                                    {processedImages.length > 3 && (
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
                                            +{processedImages.length - 3} more
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div style={{ textAlign: 'center', color: '#94a3b8' }}>
                            <Loader2 className="spin" size={32} style={{ margin: '0 auto 1rem auto' }} />
                            Parsing PDF...
                        </div>
                    )}
                </div>
                
                <button 
                  className="btn btn-secondary" 
                  onClick={() => { setFile(null); setPdfDoc(null); setProcessedImages([]); setDownloadReady(false); setProgress(0); }}
                >
                  Upload a different file
                </button>
             </div>

             <div className="controls-section">
                <div className="preview-title" style={{ marginBottom: '-0.5rem' }}>
                   <Settings size={24} color="#6366f1" />
                   Conversion Settings
                </div>

                <div className="control-group">
                   <label className="control-label">JPEG Quality</label>
                   <input 
                     type="range" 
                     min="0.1" 
                     max="1.0" 
                     step="0.1" 
                     value={quality} 
                     onChange={(e) => setQuality(parseFloat(e.target.value))}
                     className="quality-slider"
                     disabled={isProcessing}
                   />
                   <div className="quality-value">
                      <span>Low Size</span>
                      <span>{Math.round(quality * 100)}%</span>
                      <span>High Quality</span>
                   </div>
                </div>

                <div style={{ marginTop: 'auto' }}>
                    {!downloadReady ? (
                        <>
                            <button 
                              className="btn btn-primary" 
                              onClick={processPDF} 
                              disabled={!pdfDoc || isProcessing}
                            >
                                {isProcessing ? (
                                    <>
                                        <Loader2 className="spin" size={20} />
                                        Processing...
                                    </>
                                ) : (
                                    <>
                                        <ImageIcon size={20} />
                                        Convert to JPEG
                                    </>
                                )}
                            </button>

                            {isProcessing && (
                                <div className="progress-container">
                                    <div className="progress-bar">
                                        <div className="progress-fill" style={{ width: `${progress}%` }}></div>
                                    </div>
                                    <span className="progress-text">{progress}% complete</span>
                                </div>
                            )}
                        </>
                    ) : (
                        <button className="btn btn-primary" onClick={downloadImages} style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
                            <Download size={20} />
                            {processedImages.length > 1 ? 'Download ZIP Archive' : 'Download Image'}
                        </button>
                    )}
                </div>
             </div>
           </div>
        )}
      </main>
    </div>
  );
}

export default App;
