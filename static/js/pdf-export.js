(function () {
  function exportSkyMapPdf(canvas) {
    const jsPDF = window.jspdf && window.jspdf.jsPDF;

    if (!jsPDF) {
      alert("Biblioteka PDF nie została załadowana.");
      return;
    }

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    const image = canvas.toDataURL("image/png", 1.0);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.text("Mapa nieba", 105, 18, { align: "center" });
    pdf.addImage(image, "PNG", 25, 30, 160, 160);
    pdf.save("mapa-nieba.pdf");
  }

  window.exportSkyMapPdf = exportSkyMapPdf;
})();
