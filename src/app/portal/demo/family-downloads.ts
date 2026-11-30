/** Text-only PDFs for the local demonstration; no request to a mail or bank service. */
export async function downloadFamilyPdf(
  title: string,
  lines: string[],
  filename: string,
) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF();
  let y = 18;
  pdf.setFontSize(15);
  pdf.text("UPWA International Schools", 15, y);
  y += 9;
  pdf.setFontSize(12);
  pdf.text(title, 15, y);
  y += 9;
  pdf.setFontSize(10);
  for (const line of [
    "Demonstration document - browser-local sample records",
    ...lines,
  ]) {
    const wrapped = pdf.splitTextToSize(
      line.replaceAll("₦", "NGN ").replaceAll("—", "-").replaceAll("·", " / "),
      180,
    ) as string[];
    for (const part of wrapped) {
      if (y > 275) {
        pdf.addPage();
        y = 18;
      }
      pdf.text(part, 15, y);
      y += 6;
    }
    y += 2;
  }
  pdf.save(filename);
}
export async function readFamilyEvidence(file: File) {
  if (
    !file ||
    !["application/pdf", "image/jpeg", "image/png"].includes(file.type) ||
    !file.size ||
    file.size > 350 * 1024
  )
    throw new Error("Attach a sample PDF, JPEG or PNG up to 350 KB.");
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const valid =
    file.type === "application/pdf"
      ? String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-"
      : file.type === "image/jpeg"
        ? bytes[0] === 255 && bytes[1] === 216
        : bytes[0] === 137 &&
          String.fromCharCode(...bytes.slice(1, 4)) === "PNG";
  if (!valid)
    throw new Error(
      "The file content does not match its stated PDF/image type.",
    );
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(new Error("The evidence file could not be read."));
    reader.readAsDataURL(file);
  });
}
