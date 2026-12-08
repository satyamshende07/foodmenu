
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Order;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;

@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final InvoicePdfService invoicePdfService;

    @Value("${spring.mail.username}")
    private String senderEmail;

    public EmailService(
            JavaMailSender mailSender,
            InvoicePdfService invoicePdfService) {

        this.mailSender = mailSender;
        this.invoicePdfService = invoicePdfService;
    }

    // Existing reservation email functionality
    public void sendEmail(
            String recipient,
            String subject,
            String body) {

        SimpleMailMessage message = new SimpleMailMessage();

        message.setFrom(senderEmail);
        message.setTo(recipient);
        message.setSubject(subject);
        message.setText(body);

        mailSender.send(message);
    }

    // Order confirmation email with PDF invoice
    public void sendOrderConfirmation(
            String recipient,
            Order order) throws Exception {

        MimeMessage message = mailSender.createMimeMessage();

        MimeMessageHelper helper =
                new MimeMessageHelper(message, true, "UTF-8");

        helper.setFrom(senderEmail);
        helper.setTo(recipient);
        helper.setSubject("Order Confirmation - Crave & Co.");

        String emailBody = """
                <html>
                <body style="font-family: Arial, sans-serif; color: #333;">
                    <h2 style="color: #842d3a;">Crave & Co.</h2>

                    <h3>Your order has been placed successfully!</h3>

                    <p>Thank you for ordering with us.</p>

                    <p><b>Order ID:</b> %s</p>
                    <p><b>Order Date:</b> %s</p>
                    <p><b>Order Status:</b> %s</p>
                    <p><b>Delivery Address:</b> %s</p>

                    <h3>Total Amount: Rs. %s</h3>

                    <p>Your PDF invoice is attached to this email.</p>

                    <p>Thank you for choosing Crave & Co.!</p>
                    <p>Team Crave & Co.</p>
                </body>
                </html>
                """.formatted(
                order.getId(),
                order.getOrderDate(),
                order.getOrderStatus(),
                order.getAddress(),
                order.getTotalAmount()
        );

        helper.setText(emailBody, true);

        // Generate PDF invoice
        byte[] invoicePdf =
                invoicePdfService.generateInvoice(order);

        // Attach PDF to email
        helper.addAttachment(
                "Crave-Co-Invoice-" + order.getId() + ".pdf",
                new ByteArrayResource(invoicePdf)
        );

        // Send email
        mailSender.send(message);
    }

    // Delivery Partner Order Assignment Notification
    public void sendDeliveryAssignmentNotification(
            String recipient,
            Order order,
            String partnerName) {

        SimpleMailMessage message = new SimpleMailMessage();

        message.setFrom(senderEmail);
        message.setTo(recipient);
        message.setSubject("New Order Assigned - Crave & Co.");

        StringBuilder emailBody = new StringBuilder();

        emailBody.append("Hello ")
                .append(partnerName)
                .append(",\n\n");

        emailBody.append("A new order has been assigned to you!\n\n");

        emailBody.append("ORDER DETAILS\n");
        emailBody.append("------------------------------\n");

        emailBody.append("Order ID: ")
                .append(order.getId())
                .append("\n");

        emailBody.append("Customer: ")
                .append(order.getCustomerName())
                .append("\n");

        emailBody.append("Customer Mobile: ")
                .append(order.getMobileNumber())
                .append("\n");

        emailBody.append("Delivery Address: ")
                .append(order.getAddress())
                .append("\n\n");

        emailBody.append("FOOD ITEMS\n");

        if (order.getItems() != null) {
            order.getItems().forEach(item ->
                    emailBody.append("- ")
                            .append(item.getFoodName())
                            .append(" x ")
                            .append(item.getQuantity())
                            .append("\n")
            );
        }

        emailBody.append("\nTotal Amount: Rs. ")
                .append(order.getTotalAmount())
                .append("\n");

        emailBody.append("Payment Method: ")
                .append(order.getPaymentMethod())
                .append("\n");

        emailBody.append("Order Status: ")
                .append(order.getOrderStatus())
                .append("\n\n");

        emailBody.append(
                "Please log in to your Crave & Co. Delivery Dashboard "
        ).append("to view and manage this order.\n\n");

        emailBody.append("Thank you,\n");
        emailBody.append("Team Crave & Co.");

        message.setText(emailBody.toString());

        // Send assignment notification
        mailSender.send(message);
    }
}
