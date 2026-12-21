
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Order;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final InvoicePdfService invoicePdfService;

    @Value("${spring.mail.username}")
    private String senderEmail;

    // Frontend URL used in customer feedback emails
    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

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

        mailSender.send(message);
    }

    // Customer Feedback Invitation after order delivery

    // Customer Feedback Invitation after order delivery
    public void sendDeliveryFeedbackRequest(
            String recipient,
            Order order) throws Exception {

        MimeMessage message = mailSender.createMimeMessage();

        MimeMessageHelper helper =
                new MimeMessageHelper(message, true, "UTF-8");

        helper.setFrom(senderEmail);
        helper.setTo(recipient);

        helper.setSubject(
                "Rate Your Food & Delivery Experience - Crave & Co."
        );

        // Build feedback page URL
        String baseUrl = frontendUrl.replaceAll("/+$", "");

        String feedbackUrl = baseUrl
                + "/feedback?orderId="
                + URLEncoder.encode(
                order.getId(),
                StandardCharsets.UTF_8
        );

        String emailBody = """
                <html>
                <body style="
                    font-family: Arial, sans-serif;
                    color: #333;
                    background-color: #f8f5f0;
                    padding: 25px;
                ">

                    <div style="
                        max-width: 550px;
                        margin: auto;
                        background-color: #ffffff;
                        padding: 30px;
                        border-radius: 12px;
                    ">

                        <h1 style="
                            color: #842d3a;
                            text-align: center;
                        ">
                            Crave & Co.
                        </h1>

                        <h2 style="text-align: center;">
                            Your order has been delivered! 🎉
                        </h2>

                        <p>Hello,</p>

                        <p>
                            Thank you for ordering from Crave & Co.
                            We hope you enjoyed your meal and delivery experience!
                        </p>

                        <p>
                            <b>Order ID:</b> %s
                        </p>

                        <p>
                            <b>Total Amount:</b> Rs. %s
                        </p>

                        <hr style="border: 1px solid #eee;">

                        <h3 style="
                            color: #842d3a;
                            text-align: center;
                        ">
                            Share Your Experience
                        </h3>

                        <p style="text-align: center;">
                            We would love to hear your thoughts.
                            Please take a moment to rate both parts
                            of your experience.
                        </p>

                        <div style="
                            background-color: #f8f5f0;
                            padding: 18px;
                            border-radius: 8px;
                            margin: 20px 0;
                        ">

                            <h3 style="color: #842d3a;">
                                ⭐ Rate Your Food
                            </h3>

                            <p>
                                Tell us about the taste, quality
                                and presentation of your food.
                            </p>

                            <h3 style="color: #842d3a;">
                                🚴 Rate Your Delivery Partner
                            </h3>

                            <p>
                                Share your experience regarding
                                delivery speed, behaviour and service.
                            </p>

                        </div>

                        <div style="
                            text-align: center;
                            margin: 30px 0;
                        ">

                            <a href="%s" style="
                                display: inline-block;
                                padding: 14px 30px;
                                background-color: #842d3a;
                                color: #ffffff;
                                text-decoration: none;
                                border-radius: 7px;
                                font-weight: bold;
                            ">
                                Rate Your Experience
                            </a>

                        </div>

                        <p style="text-align: center; color: #777;">
                            Your feedback helps us improve
                            our food and delivery service.
                        </p>

                        <p style="text-align: center;">
                            Thank you for choosing Crave & Co.!
                        </p>

                        <p style="text-align: center;">
                            Team Crave & Co.
                        </p>

                    </div>

                </body>
                </html>
                """.formatted(
                order.getId(),
                order.getTotalAmount(),
                feedbackUrl
        );

        helper.setText(emailBody, true);

        mailSender.send(message);

        System.out.println(
                "Food and delivery partner feedback email sent to: "
                        + recipient
        );
    }

    // Send delivery OTP to customer
    public void sendDeliveryOtp(
            String recipient,
            String otp,
            String orderId) {

        SimpleMailMessage message = new SimpleMailMessage();

        message.setFrom(senderEmail);
        message.setTo(recipient);
        message.setSubject("Your Delivery Verification OTP - Crave & Co.");

        message.setText(
                "Hello,\n\n"
                        + "Your Crave & Co. order is on its way!\n\n"
                        + "Your delivery verification OTP is: " + otp + "\n\n"
                        + "Please share this OTP with the delivery partner "
                        + "only when your order arrives.\n\n"
                        + "This OTP is valid for 10 minutes.\n\n"
                        + "Order ID: " + orderId + "\n\n"
                        + "Thank you,\n"
                        + "Team Crave & Co."
        );

        mailSender.send(message);
    }
}
