
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.SupportConversation;
import com.example.foodmenu.entity.SupportMessage;
import com.example.foodmenu.entity.User;

import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.SupportConversationRepository;
import com.example.foodmenu.repository.SupportMessageRepository;
import com.example.foodmenu.repository.UserRepository;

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
import java.util.List;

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

    private static final String SUPPORT_DESTINATION = "/queue/support";

    // ==========================================
    // INDIAN STANDARD TIME
    // ==========================================

    private static final ZoneId INDIA_ZONE =
            ZoneId.of("Asia/Kolkata");

    private LocalDateTime getCurrentTime() {
        return LocalDateTime.now(INDIA_ZONE);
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

        User customer = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer not found"
                ));

        if (!"USER".equals(customer.getRole())) {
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

        } else {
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

    // ==========================================
    // GET CUSTOMER CONVERSATIONS
    // ==========================================

    public List<SupportConversation> getMyConversations(String username) {

        User customer = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer not found"
                ));

        if (!"USER".equals(customer.getRole())) {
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

        User customer = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer not found"
                ));

        if (!"USER".equals(customer.getRole())) {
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

        // Send customer message to customer immediately
        sendRealtimeMessage(username, customerMessage);

        // Notify assigned agent, if available
        if (conversation.getAssignedAgentId() != null) {

            userRepository.findAll().stream()
                    .filter(user -> conversation.getAssignedAgentId()
                            .equals(user.getId()))
                    .findFirst()
                    .ifPresent(agent ->
                            sendRealtimeMessage(
                                    agent.getUsername(),
                                    customerMessage
                            )
                    );
        }

        conversation.setUpdatedAt(now);
        conversationRepository.save(conversation);

        // Generate AI response in the background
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
    // ==========================================

    public List<SupportMessage> getConversationMessages(
            String username,
            String conversationId) {

        User customer = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer not found"
                ));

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

        return messageRepository
                .findAllByConversationIdOrderByCreatedAtAsc(conversationId);
    }

    // ==========================================
    // GET WAITING CONVERSATIONS FOR AGENTS
    // ==========================================

    public List<SupportConversation> getWaitingConversations(
            String username) {

        User agent = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Support agent not found"
                ));

        if (!"SUPPORT_AGENT".equals(agent.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only support agents can access this queue"
            );
        }

        return conversationRepository.findAllByStatus(
                "WAITING_FOR_AGENT"
        );
    }

    // ==========================================
    // ACCEPT SUPPORT CONVERSATION
    // ==========================================

    public SupportConversation acceptConversation(
            String username,
            String conversationId) {

        User agent = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Support agent not found"
                ));

        if (!"SUPPORT_AGENT".equals(agent.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only support agents can accept conversations"
            );
        }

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

        return conversation;
    }

    // ==========================================
    // SEND AGENT MESSAGE
    // ==========================================

    public SupportMessage sendAgentMessage(
            String username,
            String conversationId,
            String message) {

        User agent = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Support agent not found"
                ));

        if (!"SUPPORT_AGENT".equals(agent.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only support agents can send agent messages"
            );
        }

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

        // Send agent response to customer
        userRepository.findAll().stream()
                .filter(user -> conversation.getCustomerId()
                        .equals(user.getId()))
                .findFirst()
                .ifPresent(customer ->
                        sendRealtimeMessage(
                                customer.getUsername(),
                                supportMessage
                        )
                );

        // Send to agent's own session
        sendRealtimeMessage(username, supportMessage);

        return supportMessage;
    }

    // ==========================================
    // GET AGENT'S ASSIGNED CONVERSATIONS
    // ==========================================

    public List<SupportConversation> getMyAssignedConversations(
            String username) {

        User agent = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Support agent not found"
                ));

        if (!"SUPPORT_AGENT".equals(agent.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only support agents can access assigned conversations"
            );
        }

        return conversationRepository.findAllByAssignedAgentId(
                agent.getId()
        );
    }

    // ==========================================
    // RESOLVE CONVERSATION
    // ==========================================

    public SupportConversation resolveConversation(
            String username,
            String conversationId) {

        User agent = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Support agent not found"
                ));

        if (!"SUPPORT_AGENT".equals(agent.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only support agents can resolve conversations"
            );
        }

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

        return conversationRepository.save(conversation);
    }
}
