package com.example.foodmenu.service;

import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.OrderStatusHistory;
import com.example.foodmenu.entity.SupportConversation;
import com.example.foodmenu.entity.SupportMessage;
import com.example.foodmenu.entity.User;

import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.SupportConversationRepository;
import com.example.foodmenu.repository.SupportMessageRepository;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.dto.SupportConversationDetailsDTO;

import lombok.RequiredArgsConstructor;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class SupportService {

    private final SupportConversationRepository conversationRepository;
    private final UserRepository userRepository;
    private final SupportMessageRepository messageRepository;
    private final OrderRepository orderRepository;
    private final MongoTemplate mongoTemplate;
    private final AiSupportAsyncService aiSupportAsyncService;
    private final SimpMessagingTemplate messagingTemplate;
    private final SupportAssignmentService supportAssignmentService;

    private static final String SUPPORT_DESTINATION = "/queue/support";

    private static final ZoneId INDIA_ZONE =
            ZoneId.of("Asia/Kolkata");

    private LocalDateTime getCurrentTime() {
        return LocalDateTime.now(INDIA_ZONE);
    }


    // ROLE VALIDATION


    private boolean isSupportStaff(User user) {
        return "ADMIN".equalsIgnoreCase(user.getRole())
                || "SUPPORT_AGENT".equalsIgnoreCase(user.getRole());
    }

    private User getUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    private void validateSupportStaff(User user) {
        if (!isSupportStaff(user)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only admins and support agents can perform this action"
            );
        }
    }

    // ==========================================
    // SEND REALTIME MESSAGE
    // ==========================================

    private void sendRealtimeMessage(
            String username,
            SupportMessage message) {

        if (username == null || username.isBlank() || message == null) {
            return;
        }

        messagingTemplate.convertAndSendToUser(
                username,
                SUPPORT_DESTINATION,
                message
        );
    }

    // ==========================================
    // CREATE SUPPORT CONVERSATION
    // ==========================================

    public SupportConversation createConversation(
            String username,
            String orderId) {

        User customer = getUser(username);

        if (!"USER".equalsIgnoreCase(customer.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only customers can start support conversations"
            );
        }

        if (orderId != null && !orderId.isBlank()) {

            Order order = orderRepository.findById(orderId.trim())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Order not found"
                    ));

            if (!customer.getId().equals(order.getUserId())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You cannot create support for another customer's order"
                );
            }

            orderId = order.getId();

            validateOrderSupportEligibility(order);

            // Reuse an existing conversation while it is still open.
            List<String> openStatuses = List.of(
                    "AI_ACTIVE",
                    "WAITING_FOR_AGENT",
                    "AGENT_ACTIVE"
            );

            var existingConversation =
                    conversationRepository
                            .findFirstByCustomerIdAndOrderIdAndStatusIn(
                                    customer.getId(),
                                    orderId,
                                    openStatuses
                            );

            if (existingConversation.isPresent()) {
                return existingConversation.get();
            }

        } else {
            // General support is not tied to an order and has no order-age limit.
            orderId = null;
        }

        LocalDateTime now = getCurrentTime();

        SupportConversation conversation = new SupportConversation();

        conversation.setCustomerId(customer.getId());
        conversation.setOrderId(orderId);
        conversation.setAssignedAgentId(null);
        conversation.setStatus("AI_ACTIVE");
        conversation.setSupportMode("AI");
        conversation.setCreatedAt(now);
        conversation.setUpdatedAt(now);

        return conversationRepository.save(conversation);
    }

    /**
     * Order-linked support is available for active orders.
     * Delivered and cancelled orders remain eligible for seven days
     * from the latest matching status-history entry.
     */
    private void validateOrderSupportEligibility(Order order) {

        String orderStatus = order.getOrderStatus() == null
                ? ""
                : order.getOrderStatus().trim().toUpperCase(Locale.ROOT);

        Set<String> activeStatuses = Set.of(
                "PENDING",
                "CONFIRMED",
                "PREPARING",
                "OUT_FOR_DELIVERY"
        );

        if (activeStatuses.contains(orderStatus)) {
            return;
        }

        if (!"DELIVERED".equals(orderStatus)
                && !"CANCELLED".equals(orderStatus)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Support is not available for this order status"
            );
        }

        List<OrderStatusHistory> history = order.getStatusHistory();

        if (history == null || history.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The order status date is unavailable, so support eligibility cannot be verified"
            );
        }

        LocalDateTime terminalStatusTime = history.stream()
                .filter(entry -> entry != null
                        && entry.getStatus() != null
                        && orderStatus.equalsIgnoreCase(entry.getStatus().trim())
                        && entry.getUpdatedAt() != null)
                .max(Comparator.comparing(OrderStatusHistory::getUpdatedAt))
                .map(OrderStatusHistory::getUpdatedAt)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "The order status date is unavailable, so support eligibility cannot be verified"
                ));

        // OrderService records status-history timestamps using LocalDateTime.now(),
        // so use the same system-local clock for this comparison.
        if (LocalDateTime.now().isAfter(terminalStatusTime.plusDays(7))) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order support is available for only 7 days after delivery or cancellation"
            );
        }
    }

    // ==========================================
    // GET CUSTOMER CONVERSATIONS
    // ==========================================

    public List<SupportConversation> getMyConversations(String username) {

        User customer = getUser(username);

        if (!"USER".equalsIgnoreCase(customer.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only customers can access their conversations"
            );
        }

        return conversationRepository.findAllByCustomerId(
                customer.getId()
        );
    }

    // ==========================================
    // CUSTOMER MESSAGE + ASYNC AI RESPONSE
    // ==========================================

    public SupportMessage sendCustomerMessage(
            String username,
            String conversationId,
            String message) {

        User customer = getUser(username);

        if (!"USER".equalsIgnoreCase(customer.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only customers can send customer messages"
            );
        }

        SupportConversation conversation =
                conversationRepository.findById(conversationId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Conversation not found"
                        ));

        if (!customer.getId().equals(conversation.getCustomerId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this conversation"
            );
        }

        if ("CLOSED".equals(conversation.getStatus())
                || "RESOLVED".equals(conversation.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This conversation is no longer active"
            );
        }

        if (message == null || message.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message cannot be empty"
            );
        }

        LocalDateTime now = getCurrentTime();

        SupportMessage customerMessage = new SupportMessage();

        customerMessage.setConversationId(conversationId);
        customerMessage.setSenderId(customer.getId());
        customerMessage.setSenderType("CUSTOMER");
        customerMessage.setMessage(message.trim());
        customerMessage.setMessageType("TEXT");
        customerMessage.setCreatedAt(now);

        messageRepository.save(customerMessage);

        sendRealtimeMessage(username, customerMessage);

        // Notify assigned admin or support agent.
        if (conversation.getAssignedAgentId() != null) {

            userRepository.findById(conversation.getAssignedAgentId())
                    .ifPresent(agent ->
                            sendRealtimeMessage(
                                    agent.getUsername(),
                                    customerMessage
                            )
                    );
        }

        conversation.setUpdatedAt(now);
        conversationRepository.save(conversation);

        // Generate AI response only while AI is handling the conversation.
        if ("AI_ACTIVE".equals(conversation.getStatus())
                && "AI".equalsIgnoreCase(conversation.getSupportMode())) {

            aiSupportAsyncService.generateAiResponse(
                    conversationId,
                    username,
                    message.trim()
            );
        }

        return customerMessage;
    }

    // ==========================================
    // GET CONVERSATION MESSAGES
    // CUSTOMER, ADMIN AND ASSIGNED AGENT
    // ==========================================

    public List<SupportMessage> getConversationMessages(
            String username,
            String conversationId) {

        User user = getUser(username);

        SupportConversation conversation =
                conversationRepository.findById(conversationId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Conversation not found"
                        ));

        boolean isCustomer =
                "USER".equalsIgnoreCase(user.getRole())
                        && user.getId().equals(conversation.getCustomerId());

        boolean isAdmin =
                "ADMIN".equalsIgnoreCase(user.getRole());

        boolean isAssignedAgent =
                "SUPPORT_AGENT".equalsIgnoreCase(user.getRole())
                        && user.getId().equals(conversation.getAssignedAgentId());

        if (!isCustomer && !isAdmin && !isAssignedAgent) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this conversation"
            );
        }

        return messageRepository
                .findAllByConversationIdOrderByCreatedAtAsc(conversationId);
    }

    // ==========================================
    // GET WAITING CONVERSATIONS
    // ADMIN AND SUPPORT AGENT
    // ==========================================

    public List<SupportConversation> getWaitingConversations(
            String username) {

        User user = getUser(username);

        validateSupportStaff(user);

        return conversationRepository.findAllByStatus(
                "WAITING_FOR_AGENT"
        );
    }

    // ==========================================
    // CUSTOMER REQUESTS HUMAN AGENT
    // ==========================================

    public SupportConversation requestHumanAgent(
            String username,
            String conversationId
    ) {

        User customer = getUser(username);

        if (!"USER".equalsIgnoreCase(customer.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only customers can request human support"
            );
        }

        SupportConversation conversation =
                conversationRepository.findById(conversationId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Conversation not found"
                        ));

        if (!customer.getId().equals(conversation.getCustomerId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this conversation"
            );
        }

        if ("CLOSED".equals(conversation.getStatus())
                || "RESOLVED".equals(conversation.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This conversation is already closed"
            );
        }

        if ("AGENT_ACTIVE".equals(conversation.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A human agent is already handling this conversation"
            );
        }

        if (!"WAITING_FOR_AGENT".equals(conversation.getStatus())) {

            conversation.setStatus("WAITING_FOR_AGENT");
            conversation.setSupportMode("HUMAN");
            conversation.setAssignedAgentId(null);
            conversation.setUpdatedAt(getCurrentTime());

            conversationRepository.save(conversation);
        }

        // Automatically assign an available support agent.
        supportAssignmentService.assignWaitingConversation(
                conversation.getId()
        );

        // Return the latest conversation status.
        return conversationRepository.findById(conversationId)
                .orElse(conversation);
    }


    // ACCEPT SUPPORT CONVERSATION
    // ADMIN AND SUPPORT AGENT


    public SupportConversation acceptConversation(
            String username,
            String conversationId) {

        User agent = getUser(username);

        validateSupportStaff(agent);

        // Atomic update prevents two staff members
        // from accepting the same conversation.
        Query query = new Query(
                Criteria.where("_id").is(conversationId)
                        .and("status").is("WAITING_FOR_AGENT")
                        .and("assignedAgentId").is(null)
        );

        Update update = new Update()
                .set("assignedAgentId", agent.getId())
                .set("status", "AGENT_ACTIVE")
                .set("supportMode", "HUMAN")
                .set("updatedAt", getCurrentTime());

        SupportConversation conversation =
                mongoTemplate.findAndModify(
                        query,
                        update,
                        FindAndModifyOptions.options().returnNew(true),
                        SupportConversation.class
                );

        if (conversation == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Conversation is no longer available"
            );
        }

        // Notify customer that a human has accepted the conversation.
        SupportMessage systemMessage = new SupportMessage();

        systemMessage.setConversationId(conversationId);
        systemMessage.setSenderId(agent.getId());
        systemMessage.setSenderType("AGENT");
        systemMessage.setMessage(
                "A customer support representative has joined the conversation."
        );
        systemMessage.setMessageType("SYSTEM");
        systemMessage.setCreatedAt(getCurrentTime());

        messageRepository.save(systemMessage);

        userRepository.findById(conversation.getCustomerId())
                .ifPresent(customer ->
                        sendRealtimeMessage(
                                customer.getUsername(),
                                systemMessage
                        )
                );

        sendRealtimeMessage(username, systemMessage);

        return conversation;
    }

    // ==========================================
    // SEND ADMIN / SUPPORT AGENT MESSAGE
    // ==========================================

    public SupportMessage sendAgentMessage(
            String username,
            String conversationId,
            String message) {

        User agent = getUser(username);

        validateSupportStaff(agent);

        SupportConversation conversation =
                conversationRepository.findById(conversationId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Conversation not found"
                        ));

        if (!agent.getId().equals(conversation.getAssignedAgentId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This conversation is not assigned to you"
            );
        }

        if (!"AGENT_ACTIVE".equals(conversation.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This conversation is not active"
            );
        }

        if (message == null || message.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message cannot be empty"
            );
        }

        SupportMessage supportMessage = new SupportMessage();

        supportMessage.setConversationId(conversationId);
        supportMessage.setSenderId(agent.getId());
        supportMessage.setSenderType("AGENT");
        supportMessage.setMessage(message.trim());
        supportMessage.setMessageType("TEXT");
        supportMessage.setCreatedAt(getCurrentTime());

        messageRepository.save(supportMessage);

        conversation.setUpdatedAt(getCurrentTime());
        conversationRepository.save(conversation);

        // Send admin/agent response to customer.
        userRepository.findById(conversation.getCustomerId())
                .ifPresent(customer ->
                        sendRealtimeMessage(
                                customer.getUsername(),
                                supportMessage
                        )
                );

        // Send message to staff member's own session.
        sendRealtimeMessage(username, supportMessage);

        return supportMessage;
    }

    // ==========================================
    // GET STAFF MEMBER'S ASSIGNED CONVERSATIONS
    // ADMIN AND SUPPORT AGENT
    // ==========================================

    public List<SupportConversation> getMyAssignedConversations(
            String username) {

        User agent = getUser(username);

        validateSupportStaff(agent);

        return conversationRepository.findAllByAssignedAgentId(
                agent.getId()
        );
    }

    // ==========================================
    // RESOLVE CONVERSATION
    // ADMIN AND SUPPORT AGENT
    // ==========================================

    public SupportConversation resolveConversation(
            String username,
            String conversationId) {

        User agent = getUser(username);

        validateSupportStaff(agent);

        SupportConversation conversation =
                conversationRepository.findById(conversationId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Conversation not found"
                        ));

        if (!agent.getId().equals(conversation.getAssignedAgentId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This conversation is not assigned to you"
            );
        }

        if (!"AGENT_ACTIVE".equals(conversation.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only active conversations can be resolved"
            );
        }

        conversation.setStatus("RESOLVED");
        conversation.setUpdatedAt(getCurrentTime());

        SupportConversation savedConversation =
                conversationRepository.save(conversation);

        // Notify customer that the conversation has been resolved.
        SupportMessage systemMessage = new SupportMessage();

        systemMessage.setConversationId(conversationId);
        systemMessage.setSenderId(agent.getId());
        systemMessage.setSenderType("AGENT");
        systemMessage.setMessage(
                "Your support conversation has been resolved. Thank you for contacting Crave & Co."
        );
        systemMessage.setMessageType("SYSTEM");
        systemMessage.setCreatedAt(getCurrentTime());

        messageRepository.save(systemMessage);

        userRepository.findById(conversation.getCustomerId())
                .ifPresent(customer ->
                        sendRealtimeMessage(
                                customer.getUsername(),
                                systemMessage
                        )
                );

        sendRealtimeMessage(username, systemMessage);

        return savedConversation;
    }

    // ==========================================
// GET CUSTOMER AND ORDER DETAILS
// ADMIN AND ASSIGNED SUPPORT AGENT
// ==========================================

    public SupportConversationDetailsDTO getConversationDetails(
            String username,
            String conversationId
    ) {

        User staff = getUser(username);

        validateSupportStaff(staff);

        SupportConversation conversation =
                conversationRepository.findById(conversationId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Conversation not found"
                        ));

        // Support agents can only view their assigned conversations.
        boolean isAdmin =
                "ADMIN".equalsIgnoreCase(staff.getRole());

        boolean isAssignedAgent =
                "SUPPORT_AGENT".equalsIgnoreCase(staff.getRole())
                        && staff.getId().equals(
                        conversation.getAssignedAgentId()
                );

        if (!isAdmin && !isAssignedAgent) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only view details of conversations assigned to you"
            );
        }

        // Fetch customer.
        User customer = userRepository.findById(
                conversation.getCustomerId()
        ).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Customer not found"
        ));

        // Prepare DTO.
        SupportConversationDetailsDTO details =
                new SupportConversationDetailsDTO();

        details.setConversationId(conversation.getId());
        details.setConversationStatus(conversation.getStatus());
        details.setSupportMode(conversation.getSupportMode());

        details.setCustomerId(customer.getId());
        details.setUsername(customer.getUsername());
        details.setEmail(customer.getEmail());

        // Fetch order only when an order is linked.
        if (conversation.getOrderId() != null
                && !conversation.getOrderId().isBlank()) {

            Order order = orderRepository.findById(
                    conversation.getOrderId()
            ).orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Related order not found"
            ));

            // Verify that the order belongs to this customer.
            if (!customer.getId().equals(order.getUserId())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Order does not belong to this customer"
                );
            }

            details.setOrderId(order.getId());
            details.setCustomerName(order.getCustomerName());
            details.setMobileNumber(order.getMobileNumber());
            details.setAddress(order.getAddress());

            details.setPaymentMethod(order.getPaymentMethod());
            details.setPaymentStatus(order.getPaymentStatus());

            details.setTotalAmount(order.getTotalAmount());
            details.setOrderStatus(order.getOrderStatus());
            details.setOrderDate(order.getOrderDate());

            if (order.getItems() != null) {

                List<SupportConversationDetailsDTO.OrderItemDTO> items =
                        order.getItems().stream()
                                .map(item ->
                                        new SupportConversationDetailsDTO.OrderItemDTO(
                                                item.getFoodId(),
                                                item.getFoodName(),
                                                item.getPrice(),
                                                item.getQuantity()
                                        )
                                )
                                .toList();

                details.setItems(items);
            }
        }

        return details;
    }
}
