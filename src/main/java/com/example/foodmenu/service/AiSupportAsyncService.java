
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
    // GENERATE AI RESPONSE
    // ==========================================

    @Async("supportTaskExecutor")
    public void generateAiResponse(
            String conversationId,
            String customerUsername,
            String customerMessage
    ) {

        try {

            // Generate AI response in the background
            String aiResponse =
                    aiSupportService.generateResponse(customerMessage);

            // Check conversation still exists and is active
            SupportConversation conversation =
                    conversationRepository.findById(conversationId)
                            .orElse(null);

            if (conversation == null ||
                    !"AI_ACTIVE".equals(conversation.getStatus()) ||
                    !"AI".equalsIgnoreCase(conversation.getSupportMode())) {
                return;
            }

            // Create AI message
            SupportMessage aiMessage = new SupportMessage();

            aiMessage.setConversationId(conversationId);
            aiMessage.setSenderId(null);
            aiMessage.setSenderType("AI");
            aiMessage.setMessage(aiResponse);
            aiMessage.setMessageType("TEXT");
            aiMessage.setCreatedAt(getCurrentTime());

            messageRepository.save(aiMessage);

            // Update conversation timestamp
            conversation.setUpdatedAt(getCurrentTime());
            conversationRepository.save(conversation);

            // Send AI response through WebSocket
            messagingTemplate.convertAndSendToUser(
                    customerUsername,
                    SUPPORT_DESTINATION,
                    aiMessage
            );

        } catch (Exception exception) {

            System.err.println(
                    "AI support response failed: " +
                            exception.getMessage()
            );

            try {

                SupportConversation conversation =
                        conversationRepository.findById(conversationId)
                                .orElse(null);

                if (conversation == null ||
                        !"AI_ACTIVE".equals(conversation.getStatus())) {
                    return;
                }

                // Escalate conversation to human support
                conversation.setStatus("WAITING_FOR_AGENT");
                conversation.setSupportMode("HUMAN");
                conversation.setUpdatedAt(getCurrentTime());

                conversationRepository.save(conversation);

                // Create fallback system message
                SupportMessage systemMessage = new SupportMessage();

                systemMessage.setConversationId(conversationId);
                systemMessage.setSenderId(null);
                systemMessage.setSenderType("AI");

                systemMessage.setMessage(
                        "Our AI assistant is temporarily unavailable. " +
                                "Your conversation has been forwarded to our support team."
                );

                systemMessage.setMessageType("SYSTEM");
                systemMessage.setCreatedAt(getCurrentTime());

                messageRepository.save(systemMessage);

                // Notify customer through WebSocket
                messagingTemplate.convertAndSendToUser(
                        customerUsername,
                        SUPPORT_DESTINATION,
                        systemMessage
                );

            } catch (Exception fallbackException) {

                System.err.println(
                        "Unable to escalate support conversation: " +
                                fallbackException.getMessage()
                );
            }
        }
    }
}
