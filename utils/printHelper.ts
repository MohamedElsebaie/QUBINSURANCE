export const printElement = (elementId: string, orientation: 'portrait' | 'landscape' = 'landscape', documentTitle: string = 'QUBI Print') => {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with id ${elementId} not found`);
    return;
  }

  const safeClone = element.cloneNode(true) as HTMLElement;
  
  // Sync Inputs
  const origI = element.querySelectorAll('input, textarea');
  const cloneI = safeClone.querySelectorAll('input, textarea');
  origI.forEach((inp, i) => {
      const el = inp as HTMLInputElement;
      const target = cloneI[i] as HTMLInputElement;
      if (target) {
          if (el.type === 'checkbox' || el.type === 'radio') {
              if (el.checked) target.setAttribute('checked', 'checked');
          } else if (el.type !== 'file') {
              target.setAttribute('value', el.value);
              target.value = el.value;
              if (el.tagName === 'TEXTAREA') target.innerHTML = el.value;
          }
      }
  });

  // Sync Selects
  const origS = element.querySelectorAll('select');
  const cloneS = safeClone.querySelectorAll('select');
  origS.forEach((sel, i) => {
      const target = cloneS[i] as HTMLSelectElement;
      if (target) {
          const val = sel.value;
          const opts = target.querySelectorAll('option');
          opts.forEach(opt => {
              if (opt.value === val) opt.setAttribute('selected', 'selected');
          });
      }
  });

  safeClone.querySelectorAll('input[type="file"], input[type="range"]').forEach(el => el.remove());

  const printWindow = window.open('', '_blank', 'width=1123,height=794');
  if (!printWindow) {
    alert('Please allow popups for this website to print the form.');
    return;
  }

  const cleanTitle = documentTitle.replace(/[^\w\s\u0600-\u06FF]/gi, '');

  printWindow.document.write(`
    <!DOCTYPE html>
    <html dir="rtl">
    <head>
      <title>${cleanTitle}</title>
      <meta charset="UTF-8" />
      <script src="https://cdn.tailwindcss.com"></script>
      <link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;500;600;700;800;900&family=Almarai:wght@300;400;700;800&family=Amiri:wght@400;700&family=Cairo:wght@300;400;500;600;700;800;900&family=Changa:wght@300;400;500;600;700;800&family=El+Messiri:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Lateef:wght@400;600;700&family=Noto+Kufi+Arabic:wght@300;400;500;600;700;800;900&family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Readex+Pro:wght@300;400;500;600;700&family=Rubik:wght@400;500;600;700;800&family=Tajawal:wght@300;400;500;700;800;900&display=swap" rel="stylesheet">
      <style>
        @page { 
          size: A4 ${orientation}; 
          margin: 0;
        }
        * {
          box-sizing: border-box;
        }
        body { 
          margin: 0; padding: 0; font-family: 'IBM Plex Sans Arabic', 'Cairo', sans-serif;
          background: white !important;
          -webkit-print-color-adjust: exact !important; 
          print-color-adjust: exact !important;
          overflow-x: hidden;
        }
        .print-container {
            width: ${orientation === 'landscape' ? '297mm' : '210mm'};
            margin: 0 auto;
        }
        .print-hidden, .print\\:hidden { display: none !important; }
        @media print {
            body { zoom: normal !important; background: white !important; }
            .print-hidden, .print\\:hidden { display: none !important; }
            .print\\:block { display: block !important; }
            .print\\:inline { display: inline !important; }
            .print\\:flex { display: flex !important; }
            input, textarea, select { 
              background: transparent !important; border: none !important;
              color: #0f172a !important; -webkit-text-fill-color: #0f172a !important;
              -webkit-appearance: none !important; appearance: none !important;
            }
            /* Acrobat Fix: Ensure no complex CSS filters or shadows are active during PDF generation */
            * { filter: none !important; box-shadow: none !important; }
        }
      </style>
    </head>
    <body class="bg-white">
      <div id="print-loading-overlay" style="position:fixed; inset:0; background:white; z-index:9999; display:flex; flex-direction:column; align-items:center; justify-content:center; font-family:sans-serif;">
          <div style="width:50px; height:50px; border:5px solid #f3f3f3; border-top:5px solid #4f46e5; border-radius:50%; animation: spin 1s linear infinite;"></div>
          <p style="margin-top:20px; font-weight:bold; color:#444;">جاري تحضير ملف الـ PDF... يرجى الانتظار</p>
          <style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
      </div>
      <div class="print-container">
        ${safeClone.outerHTML}
      </div>
      <script>
        window.onload = function() {
          const images = document.getElementsByTagName('img');
          let loadedCount = 0;
          const totalImages = images.length;

          function startPrinting() {
            // إخفاء واجهة التحميل
            document.getElementById('print-loading-overlay').style.display = 'none';
            
            // البدء بالطباعة
            window.print();
            
            // أهم خطوة لـ Adobe Acrobat: 
            // تأخير إغلاق النافذة لفترة كافية (6 ثوانٍ) لضمان انتهاء المتصفح من سحب البيانات
            // إغلاق النافذة مبكراً هو السبب الرئيسي لرسالة "الملف تالف"
            setTimeout(() => {
                window.close();
            }, 6000);
          }

          function tryReady() {
            loadedCount++;
            if (loadedCount >= totalImages) {
              setTimeout(startPrinting, 1500);
            }
          }

          if (totalImages === 0) {
            setTimeout(startPrinting, 1500);
          } else {
            for (let i = 0; i < totalImages; i++) {
              if (images[i].complete) {
                tryReady();
              } else {
                images[i].onload = tryReady;
                images[i].onerror = tryReady;
              }
            }
          }
        };
      </script>
    </body>
    </html>
  `);

  printWindow.document.close();
};