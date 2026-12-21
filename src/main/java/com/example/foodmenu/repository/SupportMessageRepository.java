
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.SupportMessage;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface SupportMessageRepository
        extends MongoRepository<SupportMessage, String> {

    // Get all messages of a conversation
    List<SupportMessage> findAllByConversationIdOrderByCreatedAtAsc(
            String conversationId
    );

    // Count messages in a conversation
    long countByConversationId(String conversationId);
}
