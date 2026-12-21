
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.SupportConversation;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface SupportConversationRepository
        extends MongoRepository<SupportConversation, String> {

    // Find all conversations belonging to a customer
    List<SupportConversation> findAllByCustomerId(String customerId);

    // Find conversations assigned to a support agent
    List<SupportConversation> findAllByAssignedAgentId(String agentId);

    // Find conversations by status
    List<SupportConversation> findAllByStatus(String status);
}
