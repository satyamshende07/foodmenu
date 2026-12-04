
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.OrderItem;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.lowagie.text.Rectangle;
import java.awt.Color;

import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;

@Service
public class InvoicePdfService {

    public byte[] generateInvoice(Order order) throws Exception {

        ByteArrayOutputStream outputStream =
                new ByteArrayOutputStream();

        Document document = new Document(PageSize.A4, 40, 40, 40, 40);

        PdfWriter.getInstance(document, outputStream);

        document.open();

        // Fonts
        Font titleFont = new Font(
                Font.HELVETICA, 24, Font.BOLD,
                new Color(132, 45, 58)
        );

        Font headingFont = new Font(
                Font.HELVETICA, 14, Font.BOLD
        );

        Font normalFont = new Font(
                Font.HELVETICA, 10, Font.NORMAL
        );

        Font boldFont = new Font(
                Font.HELVETICA, 10, Font.BOLD
        );

        // Company heading
        Paragraph title = new Paragraph(
                "CRAVE & CO.",
                titleFont
        );

        title.setAlignment(Element.ALIGN_CENTER);
        document.add(title);

        Paragraph subtitle = new Paragraph(
                "ORDER INVOICE",
                headingFont
        );

        subtitle.setAlignment(Element.ALIGN_CENTER);
        document.add(subtitle);

        document.add(new Paragraph(" "));

        // Order details
        document.add(new Paragraph(
                "Order ID: " + order.getId(), normalFont
        ));

        document.add(new Paragraph(
                "Order Date: " + order.getOrderDate(), normalFont
        ));

        document.add(new Paragraph(
                "Order Status: " + order.getOrderStatus(), normalFont
        ));

        document.add(new Paragraph(
                "Delivery Address: " + order.getAddress(), normalFont
        ));

        document.add(new Paragraph(" "));
        document.add(new Paragraph("Order Items", headingFont));
        document.add(new Paragraph(" "));

        // Items table
        PdfPTable table = new PdfPTable(4);
        table.setWidthPercentage(100);
        table.setWidths(new float[]{4, 1.5f, 2, 2});

        addHeaderCell(table, "Food Item");
        addHeaderCell(table, "Quantity");
        addHeaderCell(table, "Price");
        addHeaderCell(table, "Subtotal");

        for (OrderItem item : order.getItems()) {

            addBodyCell(table, item.getFoodName(), normalFont);

            addBodyCell(
                    table,
                    String.valueOf(item.getQuantity()),
                    normalFont
            );

            addBodyCell(
                    table,
                    "Rs. " + item.getPrice(),
                    normalFont
            );

            addBodyCell(
                    table,
                    "Rs. " + (
                            item.getPrice() * item.getQuantity()
                    ),
                    normalFont
            );
        }

        document.add(table);

        document.add(new Paragraph(" "));

        Paragraph total = new Paragraph(
                "Total Amount: Rs. " + order.getTotalAmount(),
                headingFont
        );

        total.setAlignment(Element.ALIGN_RIGHT);
        document.add(total);

        document.add(new Paragraph(" "));

        Paragraph footer = new Paragraph(
                "Thank you for ordering with Crave & Co.!",
                normalFont
        );

        footer.setAlignment(Element.ALIGN_CENTER);
        document.add(footer);

        document.close();

        return outputStream.toByteArray();
    }

    private void addHeaderCell(PdfPTable table, String text) {

        Font headerFont = new Font(
                Font.HELVETICA, 10, Font.BOLD,
                Color.WHITE
        );

        PdfPCell cell = new PdfPCell(
                new Phrase(text, headerFont)
        );

        cell.setBackgroundColor(new Color(132, 45, 58));
        cell.setPadding(8);
        cell.setBorder(Rectangle.NO_BORDER);

        table.addCell(cell);
    }

    private void addBodyCell(
            PdfPTable table,
            String text,
            Font font) {

        PdfPCell cell = new PdfPCell(
                new Phrase(text == null ? "" : text, font)
        );

        cell.setPadding(8);
        cell.setBorder(Rectangle.BOTTOM);
        cell.setBorderColor(new Color(220, 220, 220));

        table.addCell(cell);
    }
}
