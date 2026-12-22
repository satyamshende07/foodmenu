
package com.example.foodmenu.service;

import com.example.foodmenu.entity.SupportConversation;
import com.example.foodmenu.entity.SupportMessage;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.SupportConversationRepository;
import com.example.foodmenu.repository.SupportMessageRepository;
import com.example.foodmenu.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SupportAssignmentService {

    private final SupportConversationRepository conversationRepository;
    private final UserRepository userRepository;
    private final SupportMessageRepository messageRepository;
    private final MongoTemplate mongoTemplate;
    private final SimpMessagingTemplate messagingTemplate;

    private static final String SUPPORT_DESTINATION = "/queue/support";

    private static final ZoneId INDIA_ZONE =
            ZoneId.of("Asia/Kolkata");

    private LocalDateTime getCurrentTime() {
        return LocalDateTime.now(INDIA_ZONE);
    }

    // Assign a waiting conversation to any available support agent.
    public boolean assignWaitingConversation(String conversationId) {

        List<User> availableAgents =
                userRepository.findByRoleAndSupportAvailableTrue(
                        "SUPPORT_AGENT"
                );

        for (User agent : availableAgents) {

            SupportConversation conversation =
                    assignConversationToAgent(conversationId, agent);

            if (conversation != null) {
                notifyAssignment(conversation, agent);
                return true;
            }
        }

        return false;
    }

    // Assign one existing waiting conversation to a newly available agent.
    public boolean assignNextWaitingConversationToAgent(String agentId) {

        User agent = userRepository.findById(agentId).orElse(null);

        if (agent == null
                || !"SUPPORT_AGENT".equalsIgnoreCase(agent.getRole())
                || !Boolean.TRUE.equals(agent.getSupportAvailable())) {
            return false;
        }

        List<SupportConversation> waitingConversations =
                conversationRepository.findAllByStatus(
                        "WAITING_FOR_AGENT"
                );

        for (SupportConversation waiting : waitingConversations) {

            SupportConversation assigned =
                    assignConversationToAgent(waiting.getId(), agent);

            if (assigned != null) {
                notifyAssignment(assigned, agent);
                return true;
            }
        }

        return false;
    }

    // Atomically claim a conversation so two agents cannot receive it.
    private SupportConversation assignConversationToAgent(
            String conversationId,
            User agent
    ) {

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

        return mongoTemplate.findAndModify(
                query,
                update,
                FindAndModifyOptions.options().returnNew(true),
                SupportConversation.class
        );
    }

    // Notify customer and assigned support agent.
    private void notifyAssignment(
            SupportConversation conversation,
            User agent
    ) {

        SupportMessage systemMessage = new SupportMessage();

        systemMessage.setConversationId(conversation.getId());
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
                        messagingTemplate.convertAndSendToUser(
                                customer.getUsername(),
                                SUPPORT_DESTINATION,
                                systemMessage
                        )
                );

        messagingTemplate.convertAndSendToUser(
                agent.getUsername(),
                SUPPORT_DESTINATION,
                systemMessage
        );
    }
}

