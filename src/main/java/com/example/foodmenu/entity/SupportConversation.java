
package com.example.foodmenu.entity;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "support_conversations")
public class SupportConversation {

    @Id
    private String id;

    private String customerId;

    private String orderId;

    private String assignedAgentId;

    // AI_ACTIVE, WAITING_FOR_AGENT, AGENT_ACTIVE,
    // RESOLVED, CLOSED
    private String status;

    // AI or HUMAN
    private String supportMode;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
