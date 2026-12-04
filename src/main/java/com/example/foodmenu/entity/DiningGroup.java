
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
@Document(collection = "dining_groups")
public class DiningGroup {

    @Id
    private String id;

    private String groupCode;

    private String hostUserId;

    private String hostUsername;

    private List<GroupMember> members = new ArrayList<>();

    private String status;

    private LocalDateTime createdAt;

    // Embedded group member details
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GroupMember {

        private String userId;

        private String username;

        private LocalDateTime joinedAt;
    }
}
