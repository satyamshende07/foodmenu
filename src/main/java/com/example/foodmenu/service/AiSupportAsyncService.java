
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.OrderItem;
import com.example.foodmenu.entity.SupportConversation;
import com.example.foodmenu.entity.SupportMessage;

import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.SupportConversationRepository;
import com.example.foodmenu.repository.SupportMessageRepository;
import com.example.foodmenu.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Service
@RequiredArgsConstructor
public class AiSupportAsyncService {

    private final AiSupportService aiSupportService;
    private final SupportConversationRepository conversationRepository;
    private final SupportMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final SupportAssignmentService supportAssignmentService;

    private static final String SUPPORT_DESTINATION = "/queue/support";

    private static final String ESCALATION_MARKER =
            "[ESCALATE_TO_HUMAN]";

    private static final ZoneId INDIA_ZONE =
            ZoneId.of("Asia/Kolkata");

    private LocalDateTime getCurrentTime() {
        return LocalDateTime.now(INDIA_ZONE);
    }

    // ==========================================
    // BUILD VERIFIED ORDER CONTEXT
    // ==========================================

    private String buildOrderContext(SupportConversation conversation) {

        if (conversation.getOrderId() == null
                || conversation.getOrderId().isBlank()) {

            return null;
        }

        Order order = orderRepository
                .findById(conversation.getOrderId())
                .orElse(null);

        if (order == null) {
            return "An order is linked to this conversation, "
                    + "but its details could not be retrieved. "
                    + "Do not invent order information.";
        }

        // Verify that this order belongs to this customer.
        if (!conversation.getCustomerId().equals(order.getUserId())) {
            return "Order ownership could not be verified. "
                    + "Do not disclose or use any order information.";
        }

        StringBuilder context = new StringBuilder();

        context.append("A verified customer order is linked ")
                .append("to this support conversation.\n\n");

        context.append("Order ID: ")
                .append(order.getId()).append("\n");

        context.append("Customer Name: ")
                .append(order.getCustomerName()).append("\n");

        context.append("Order Status: ")
                .append(order.getOrderStatus()).append("\n");

        context.append("Payment Method: ")
                .append(order.getPaymentMethod()).append("\n");

        context.append("Payment Status: ")
                .append(order.getPaymentStatus()).append("\n");

        context.append("Delivery Address: ")
                .append(order.getAddress()).append("\n");

        context.append("Delivery Partner: ")
                .append(order.getDeliveryPartnerName() == null
                        ? "Not assigned / unavailable"
                        : order.getDeliveryPartnerName())
                .append("\n");

        context.append("Total Amount: ₹")
                .append(order.getTotalAmount()).append("\n");

        context.append("Order Date: ")
                .append(order.getOrderDate()).append("\n");

        context.append("\nORDERED ITEMS:\n");

        if (order.getItems() != null && !order.getItems().isEmpty()) {

            for (OrderItem item : order.getItems()) {

                context.append("- ")
                        .append(item.getFoodName())
                        .append(" | Quantity: ")
                        .append(item.getQuantity())
                        .append(" | Price: ₹")
                        .append(item.getPrice())
                        .append("\n");
            }

        } else {
            context.append("No item details available.\n");
        }

        context.append("\nUse these verified details when helping ")
                .append("the customer. Do not ask for the order ID ")
                .append("again.");

        return context.toString();
    }

    // ==========================================
    // GENERATE AI RESPONSE
    // ==========================================

    @Async("supportTaskExecutor")
    public void generateAiResponse(
            String conversationId,
            String customerUsername,
            String customerMessage
    ) {

        try {

            // Fetch conversation before generating the response.
            SupportConversation conversation =
                    conversationRepository.findById(conversationId)
                            .orElse(null);

            if (conversation == null
                    || !"AI_ACTIVE".equals(conversation.getStatus())
                    || !"AI".equalsIgnoreCase(
                    conversation.getSupportMode())) {

                return;
            }

            // Retrieve verified linked order details.
            String orderContext = buildOrderContext(conversation);

            // Generate response using the customer message
            // and verified order context.
            String aiResponse = aiSupportService.generateResponse(
                    customerMessage,
                    orderContext
            );

            // Check conversation status again.
            conversation = conversationRepository
                    .findById(conversationId)
                    .orElse(null);

            if (conversation == null
                    || !"AI_ACTIVE".equals(conversation.getStatus())
                    || !"AI".equalsIgnoreCase(
                    conversation.getSupportMode())) {

                return;
            }

            // ==========================================
            // AUTOMATIC HUMAN ESCALATION
            // ==========================================

            if (aiResponse.contains(ESCALATION_MARKER)) {

                conversation.setStatus("WAITING_FOR_AGENT");
                conversation.setSupportMode("HUMAN");
                conversation.setAssignedAgentId(null);
                conversation.setUpdatedAt(getCurrentTime());

                conversationRepository.save(conversation);

                boolean assigned =
                        supportAssignmentService
                                .assignWaitingConversation(conversationId);

                if (!assigned) {

                    SupportMessage systemMessage = new SupportMessage();

                    systemMessage.setConversationId(conversationId);
                    systemMessage.setSenderId(null);
                    systemMessage.setSenderType("AI");

                    systemMessage.setMessage(
                            "I'll connect you with a human customer "
                                    + "support representative. Please wait "
                                    + "while we find an available agent."
                    );

                    systemMessage.setMessageType("SYSTEM");
                    systemMessage.setCreatedAt(getCurrentTime());

                    messageRepository.save(systemMessage);

                    messagingTemplate.convertAndSendToUser(
                            customerUsername,
                            SUPPORT_DESTINATION,
                            systemMessage
                    );
                }

                return;
            }

            // ==========================================
            // NORMAL AI RESPONSE
            // ==========================================

            SupportMessage aiMessage = new SupportMessage();

            aiMessage.setConversationId(conversationId);
            aiMessage.setSenderId(null);
            aiMessage.setSenderType("AI");
            aiMessage.setMessage(aiResponse);
            aiMessage.setMessageType("TEXT");
            aiMessage.setCreatedAt(getCurrentTime());

            messageRepository.save(aiMessage);

            conversation.setUpdatedAt(getCurrentTime());
            conversationRepository.save(conversation);

            messagingTemplate.convertAndSendToUser(
                    customerUsername,
                    SUPPORT_DESTINATION,
                    aiMessage
            );

        } catch (Exception exception) {

            System.err.println(
                    "AI support response failed: "
                            + exception.getMessage()
            );

            // ==========================================
            // FALLBACK TO HUMAN SUPPORT
            // ==========================================

            try {

                SupportConversation conversation =
                        conversationRepository.findById(conversationId)
                                .orElse(null);

                if (conversation == null
                        || !"AI_ACTIVE".equals(conversation.getStatus())
                        || !"AI".equalsIgnoreCase(
                        conversation.getSupportMode())) {

                    return;
                }

                conversation.setStatus("WAITING_FOR_AGENT");
                conversation.setSupportMode("HUMAN");
                conversation.setAssignedAgentId(null);
                conversation.setUpdatedAt(getCurrentTime());

                conversationRepository.save(conversation);

                boolean assigned =
                        supportAssignmentService
                                .assignWaitingConversation(conversationId);

                if (!assigned) {

                    SupportMessage systemMessage = new SupportMessage();

                    systemMessage.setConversationId(conversationId);
                    systemMessage.setSenderId(null);
                    systemMessage.setSenderType("AI");

                    systemMessage.setMessage(
                            "Our AI assistant is temporarily unavailable. "
                                    + "Your conversation has been forwarded "
                                    + "to our support team."
                    );

                    systemMessage.setMessageType("SYSTEM");
                    systemMessage.setCreatedAt(getCurrentTime());

                    messageRepository.save(systemMessage);

                    messagingTemplate.convertAndSendToUser(
                            customerUsername,
                            SUPPORT_DESTINATION,
                            systemMessage
                    );
                }

            } catch (Exception fallbackException) {

                System.err.println(
                        "Unable to escalate support conversation: "
                                + fallbackException.getMessage()
                );
            }
        }
    }
}
