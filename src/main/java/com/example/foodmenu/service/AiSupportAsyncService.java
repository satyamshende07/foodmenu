
package com.example.foodmenu.service;

import com.example.foodmenu.entity.SupportConversation;
import com.example.foodmenu.entity.SupportMessage;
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
    // GENERATE AI RESPONSE
    // ==========================================

    @Async("supportTaskExecutor")
    public void generateAiResponse(
            String conversationId,
            String customerUsername,
            String customerMessage
    ) {

        try {

            // Generate AI response.
            String aiResponse =
                    aiSupportService.generateResponse(customerMessage);

            // Check whether conversation still exists.
            SupportConversation conversation =
                    conversationRepository.findById(conversationId)
                            .orElse(null);

            if (conversation == null
                    || !"AI_ACTIVE".equals(conversation.getStatus())
                    || !"AI".equalsIgnoreCase(conversation.getSupportMode())) {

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

                // Try to automatically assign an available agent.
                boolean assigned =
                        supportAssignmentService
                                .assignWaitingConversation(conversationId);

                // If no agent is available, notify the customer.
                if (!assigned) {

                    SupportMessage systemMessage = new SupportMessage();

                    systemMessage.setConversationId(conversationId);
                    systemMessage.setSenderId(null);
                    systemMessage.setSenderType("AI");

                    systemMessage.setMessage(
                            "I'll connect you with a human customer support representative. "
                                    + "Please wait while we find an available agent."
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
                        || !"AI".equalsIgnoreCase(conversation.getSupportMode())) {

                    return;
                }

                conversation.setStatus("WAITING_FOR_AGENT");
                conversation.setSupportMode("HUMAN");
                conversation.setAssignedAgentId(null);
                conversation.setUpdatedAt(getCurrentTime());

                conversationRepository.save(conversation);

                // Try to automatically assign an available agent.
                boolean assigned =
                        supportAssignmentService
                                .assignWaitingConversation(conversationId);

                // If no agent is available, notify the customer.
                if (!assigned) {

                    SupportMessage systemMessage = new SupportMessage();

                    systemMessage.setConversationId(conversationId);
                    systemMessage.setSenderId(null);
                    systemMessage.setSenderType("AI");

                    systemMessage.setMessage(
                            "Our AI assistant is temporarily unavailable. "
                                    + "Your conversation has been forwarded to our support team."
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
