package com.example.foodmenu.repository;

import com.example.foodmenu.entity.SupportConversation;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface SupportConversationRepository
        extends MongoRepository<SupportConversation, String> {

    List<SupportConversation> findAllByCustomerId(String customerId);

    List<SupportConversation> findAllByAssignedAgentId(String agentId);

    List<SupportConversation> findAllByStatus(String status);

    Optional<SupportConversation> findFirstByCustomerIdAndOrderIdAndStatusIn(
            String customerId,
            String orderId,
            List<String> statuses
    );
}