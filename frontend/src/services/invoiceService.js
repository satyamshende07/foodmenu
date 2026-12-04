
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const generateInvoice = (order) => {
  const doc = new jsPDF();

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const formatAmount = (amount) =>
    `Rs. ${Number(amount || 0).toFixed(2)}`;

  // HEADER
  doc.setFillColor(27, 25, 22);
  doc.rect(0, 0, pageWidth, 40, "F");

  doc.setTextColor(201, 169, 110);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("CRAVE & CO.", margin, 18);

  doc.setTextColor(245, 240, 232);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Delicious Food, Delivered With Love", margin, 26);

  doc.setTextColor(201, 169, 110);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.text("INVOICE", pageWidth - margin, 20, {
    align: "right",
  });

  doc.setFontSize(8);
  doc.setTextColor(245, 240, 232);
  doc.text("ORDER RECEIPT", pageWidth - margin, 27, {
    align: "right",
  });

  // INVOICE GENERATION DATE
  doc.setTextColor(110, 110, 110);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  doc.text(
    `Generated: ${formatDate(new Date())}`,
    pageWidth - margin,
    48,
    { align: "right" }
  );

  // INFORMATION CARDS
  const cardY = 55;
  const cardWidth = 88;
  const cardHeight = 54;
  const gap = 4;

  doc.setFillColor(248, 245, 240);

  doc.roundedRect(
    margin,
    cardY,
    cardWidth,
    cardHeight,
    3,
    3,
    "F"
  );

  doc.roundedRect(
    margin + cardWidth + gap,
    cardY,
    cardWidth,
    cardHeight,
    3,
    3,
    "F"
  );

  // CARD HEADINGS
  doc.setTextColor(132, 45, 58);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);

  doc.text("ORDER INFORMATION", margin + 5, cardY + 9);

  doc.text(
    "CUSTOMER DETAILS",
    margin + cardWidth + gap + 5,
    cardY + 9
  );

  // ORDER DETAILS
  doc.setTextColor(45, 45, 45);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);

  const orderDetails = [
    `Order ID: ${order.id || "N/A"}`,
    `Date: ${formatDate(order.orderDate)}`,
    `Payment: ${order.paymentMethod || "N/A"}`,
    `Status: ${(order.orderStatus || "N/A").replaceAll("_", " ")}`,
  ];

  orderDetails.forEach((detail, index) => {
    doc.text(detail, margin + 5, cardY + 18 + index * 8);
  });

  // CUSTOMER DETAILS
  const rightX = margin + cardWidth + gap + 5;

  doc.text(
    `Name: ${order.customerName || "N/A"}`,
    rightX,
    cardY + 18
  );

  doc.text(
    `Mobile: ${order.mobileNumber || "N/A"}`,
    rightX,
    cardY + 26
  );

  doc.text("Delivery Address:", rightX, cardY + 34);

  const addressLines = doc.splitTextToSize(
    order.address || "N/A",
    cardWidth - 10
  );

  doc.text(addressLines.slice(0, 2), rightX, cardY + 42);

  // ORDER SUMMARY HEADING
  doc.setTextColor(45, 45, 45);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);

  doc.text("ORDER SUMMARY", margin, 123);

  // ORDER ITEMS
  const tableRows = (order.items || []).map((item, index) => [
    index + 1,
    item.foodName || "Food Item",
    item.quantity || 0,
    formatAmount(item.price),
    formatAmount(
      Number(item.price || 0) * Number(item.quantity || 0)
    ),
  ]);

  autoTable(doc, {
    startY: 128,

    margin: {
      left: margin,
      right: margin,
    },

    tableWidth: "auto",

    head: [[
      "No.",
      "Food Item",
      "Qty",
      "Price",
      "Subtotal",
    ]],

    body: tableRows,

    theme: "plain",

    headStyles: {
      fillColor: [132, 45, 58],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
      cellPadding: 5,
      halign: "center",
      lineWidth: 0,
    },

    bodyStyles: {
      textColor: [45, 45, 45],
      fontSize: 9,
      cellPadding: 5,
      lineWidth: 0,
    },

    alternateRowStyles: {
      fillColor: [248, 245, 240],
    },

    styles: {
      lineWidth: 0,
      overflow: "linebreak",
      valign: "middle",
    },

    columnStyles: {
      0: {
        cellWidth: 16,
        halign: "center",
      },
      1: {
        cellWidth: "auto",
      },
      2: {
        cellWidth: 18,
        halign: "center",
      },
      3: {
        cellWidth: 34,
        halign: "right",
      },
      4: {
        cellWidth: 34,
        halign: "right",
      },
    },
  });

  // TOTAL AMOUNT
  let finalY = doc.lastAutoTable.finalY + 12;

  if (finalY > pageHeight - 35) {
    doc.addPage();
    finalY = 25;
  }

  doc.setFillColor(248, 245, 240);

  doc.roundedRect(
    margin,
    finalY - 7,
    pageWidth - margin * 2,
    18,
    3,
    3,
    "F"
  );

  doc.setTextColor(132, 45, 58);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);

  doc.text(
    `TOTAL AMOUNT: ${formatAmount(order.totalAmount)}`,
    pageWidth - margin - 5,
    finalY + 4,
    { align: "right" }
  );

  // FOOTER ON EVERY PAGE
  const totalPages = doc.internal.getNumberOfPages();

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    doc.setDrawColor(201, 169, 110);

    doc.line(
      margin,
      pageHeight - 20,
      pageWidth - margin,
      pageHeight - 20
    );

    doc.setTextColor(110, 110, 110);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);

    doc.text(
      "Thank you for ordering with Crave & Co.!",
      pageWidth / 2,
      pageHeight - 13,
      { align: "center" }
    );

    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 7,
      { align: "right" }
    );
  }

  // DOWNLOAD PDF
  doc.save(`Crave-Co-Invoice-${order.id || "Order"}.pdf`);
};
