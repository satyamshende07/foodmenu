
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
@Document(collection = "support_messages")
public class SupportMessage {

    @Id
    private String id;

    private String conversationId;

    private String senderId;

    // CUSTOMER, AI, AGENT
    private String senderType;

    private String message;

    // TEXT, SYSTEM
    private String messageType;

    private LocalDateTime createdAt;
}
