
package com.example.foodmenu.controller;

import com.example.foodmenu.dto.SupportConversationRequest;
import com.example.foodmenu.dto.SupportMessageRequest;
import com.example.foodmenu.entity.SupportConversation;
import com.example.foodmenu.entity.SupportMessage;
import com.example.foodmenu.service.SupportService;
import com.example.foodmenu.dto.SupportConversationDetailsDTO;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/support")
@RequiredArgsConstructor
public class SupportController {

    private final SupportService supportService;

    // ==========================================
    // CUSTOMER SUPPORT
    // ==========================================

    @PostMapping("/conversations")
    public ResponseEntity<SupportConversation> createConversation(
            @RequestBody SupportConversationRequest request,
            Authentication authentication
    ) {

        SupportConversation conversation =
                supportService.createConversation(
                        authentication.getName(),
                        request.getOrderId()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(conversation);
    }

    @GetMapping("/conversations/my")
    public ResponseEntity<List<SupportConversation>> getMyConversations(
            Authentication authentication
    ) {

        return ResponseEntity.ok(
                supportService.getMyConversations(
                        authentication.getName()
                )
        );
    }

    @GetMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<List<SupportMessage>> getConversationMessages(
            @PathVariable String conversationId,
            Authentication authentication
    ) {

        return ResponseEntity.ok(
                supportService.getConversationMessages(
                        authentication.getName(),
                        conversationId
                )
        );
    }

    @PostMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<SupportMessage> sendMessage(
            @PathVariable String conversationId,
            @Valid @RequestBody SupportMessageRequest request,
            Authentication authentication
    ) {

        SupportMessage message =
                supportService.sendCustomerMessage(
                        authentication.getName(),
                        conversationId,
                        request.getMessage()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(message);
    }

    // ==========================================
    // REQUEST HUMAN AGENT
    // ==========================================

    @PutMapping("/conversations/{conversationId}/request-agent")
    public ResponseEntity<SupportConversation> requestHumanAgent(
            @PathVariable String conversationId,
            Authentication authentication
    ) {

        SupportConversation conversation =
                supportService.requestHumanAgent(
                        authentication.getName(),
                        conversationId
                );

        return ResponseEntity.ok(conversation);
    }

    // ==========================================
    // ADMIN AND SUPPORT AGENT DASHBOARD
    // ==========================================

    // Get conversations waiting for human support
    @GetMapping("/agent/queue")
    public ResponseEntity<List<SupportConversation>> getWaitingConversations(
            Authentication authentication
    ) {

        return ResponseEntity.ok(
                supportService.getWaitingConversations(
                        authentication.getName()
                )
        );
    }

    // Accept a waiting conversation
    @PutMapping("/agent/conversations/{conversationId}/accept")
    public ResponseEntity<SupportConversation> acceptConversation(
            @PathVariable String conversationId,
            Authentication authentication
    ) {

        SupportConversation conversation =
                supportService.acceptConversation(
                        authentication.getName(),
                        conversationId
                );

        return ResponseEntity.ok(conversation);
    }

    // Send admin/support agent reply
    @PostMapping("/agent/conversations/{conversationId}/messages")
    public ResponseEntity<SupportMessage> sendAgentMessage(
            @PathVariable String conversationId,
            @Valid @RequestBody SupportMessageRequest request,
            Authentication authentication
    ) {

        SupportMessage message =
                supportService.sendAgentMessage(
                        authentication.getName(),
                        conversationId,
                        request.getMessage()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(message);
    }

    // Get conversations assigned to logged-in staff member
    @GetMapping("/agent/conversations/my")
    public ResponseEntity<List<SupportConversation>> getMyAssignedConversations(
            Authentication authentication
    ) {

        return ResponseEntity.ok(
                supportService.getMyAssignedConversations(
                        authentication.getName()
                )
        );
    }

    // Get customer and order details for a conversation
    @GetMapping("/agent/conversations/{conversationId}/details")
    public ResponseEntity<SupportConversationDetailsDTO> getConversationDetails(
            @PathVariable String conversationId,
            Authentication authentication
    ) {

        return ResponseEntity.ok(
                supportService.getConversationDetails(
                        authentication.getName(),
                        conversationId
                )
        );
    }

    // Resolve conversation
    @PutMapping("/agent/conversations/{conversationId}/resolve")
    public ResponseEntity<SupportConversation> resolveConversation(
            @PathVariable String conversationId,
            Authentication authentication
    ) {

        return ResponseEntity.ok(
                supportService.resolveConversation(
                        authentication.getName(),
                        conversationId
                )
        );
    }
}
