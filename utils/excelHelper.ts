/**
 * تصدير جدول أو عنصر HTML إلى Excel
 * يستخدم التحميل الديناميكي لمكتبة xlsx لتخفيف حمل البناء
 */
export const exportToExcel = async (elementId: string, fileName: string = 'QUBI_Report') => {
  try {
    const element = document.getElementById(elementId);
    if (!element) return;

    // Dynamic Import: Load library only when action is triggered
    const XLSX = await import('xlsx');

    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.print-hidden, button, input[type="range"], select').forEach(el => el.remove());
    
    clone.querySelectorAll('input, textarea').forEach(input => {
      const span = document.createElement('span');
      span.innerText = (input as HTMLInputElement).value || '';
      if (input.parentNode) input.parentNode.replaceChild(span, input);
    });

    const worksheet = XLSX.utils.table_to_sheet(clone);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data");
    XLSX.writeFile(workbook, `${fileName}_${new Date().toISOString().split('T')[0]}.xlsx`);
  } catch (error) {
    console.error('Excel Export Error:', error);
  }
};

/**
 * تصدير محتوى HTML إلى ملف Word (Doc)
 */
export const exportToWord = (elementId: string, fileName: string = 'QUBI_Document') => {
  try {
    const element = document.getElementById(elementId);
    if (!element) return;

    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.print-hidden, button, input[type="range"], select').forEach(el => el.remove());

    const content = clone.innerHTML;
    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' " +
            "xmlns:w='urn:schemas-microsoft-com:office:word' " +
            "xmlns='http://www.w3.org/TR/REC-html40'>" +
            "<head><meta charset='utf-8'><title>Export HTML to Word</title><style>" +
            "body { font-family: 'Cairo', sans-serif; direction: rtl; text-align: right; }" +
            "table { border-collapse: collapse; width: 100%; } td, th { border: 1px solid black; padding: 5px; }" +
            "</style></head><body>";
    const footer = "</body></html>";
    const sourceHTML = header + content + footer;
    
    const source = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(sourceHTML);
    const fileDownload = document.createElement("a");
    document.body.appendChild(fileDownload);
    fileDownload.href = source;
    fileDownload.download = `${fileName}.doc`;
    fileDownload.click();
    document.body.removeChild(fileDownload);
  } catch (error) {
    console.error('Word Export Error:', error);
  }
};