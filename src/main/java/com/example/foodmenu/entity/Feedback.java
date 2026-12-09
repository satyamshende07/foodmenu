
package com.example.foodmenu.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "feedbacks")
public class Feedback {

    @Id
    private String id;

    // Order associated with this feedback
    private String orderId;

    // Customer who submitted the feedback
    private String userId;

    // Rating between 1 and 5
    private int rating;

    // Customer's review message
    private String message;

    // Feedback submission date
    private LocalDateTime createdAt;
}
