
package com.example.foodmenu.entity;

import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "group_food_votes")
public class GroupFoodVote {

    @Id
    private String id;

    private String groupCode;

    private String foodId;

    private String foodName;

    private double price;

    private String proposedByUserId;

    private String proposedByUsername;

    private List<String> upvotedByUserIds = new ArrayList<>();

    private List<String> downvotedByUserIds = new ArrayList<>();

    private LocalDateTime createdAt;
}
