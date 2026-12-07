
package com.example.foodmenu.service;

import com.example.foodmenu.entity.DiningGroup;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.DiningGroupRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class DiningGroupService {

    private final DiningGroupRepository diningGroupRepository;
    private final UserRepository userRepository;

    public DiningGroupService(
            DiningGroupRepository diningGroupRepository,
            UserRepository userRepository) {

        this.diningGroupRepository = diningGroupRepository;
        this.userRepository = userRepository;
    }

    // Create a new dining group
    public DiningGroup createGroup(String username) {

        User host = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        DiningGroup group = new DiningGroup();

        group.setGroupCode(generateGroupCode());
        group.setHostUserId(host.getId());
        group.setHostUsername(host.getUsername());

        group.getMembers().add(
                new DiningGroup.GroupMember(
                        host.getId(),
                        host.getUsername(),
                        LocalDateTime.now()
                )
        );

        group.setStatus("OPEN");
        group.setCreatedAt(LocalDateTime.now());

        return diningGroupRepository.save(group);
    }

    // Join an existing dining group
    public DiningGroup joinGroup(String groupCode, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        DiningGroup group = diningGroupRepository
                .findByGroupCode(groupCode.toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Invalid group code"
                ));

        // Check whether group is open
        if (!"OPEN".equals(group.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This dining group is closed"
            );
        }

        // Prevent duplicate membership
        boolean alreadyJoined = group.getMembers().stream()
                .anyMatch(member ->
                        member.getUserId().equals(user.getId())
                );

        if (alreadyJoined) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already joined this group"
            );
        }

        // Add new member
        group.getMembers().add(
                new DiningGroup.GroupMember(
                        user.getId(),
                        user.getUsername(),
                        LocalDateTime.now()
                )
        );

        return diningGroupRepository.save(group);
    }

    // Get dining group details (Members only)
    public DiningGroup getGroup(String groupCode, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        DiningGroup group = diningGroupRepository
                .findByGroupCode(groupCode.toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Dining group not found"
                ));

        // Check whether the user is a member
        boolean isMember = group.getMembers().stream()
                .anyMatch(member ->
                        member.getUserId().equals(user.getId())
                );

        if (!isMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a member of this dining group"
            );
        }

        return group;
    }

    // Close a dining group (Host only)
    public DiningGroup closeGroup(String groupCode, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        DiningGroup group = diningGroupRepository
                .findByGroupCode(groupCode.toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Dining group not found"
                ));

        // Only the host can close the group
        if (!group.getHostUserId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the host can close this group"
            );
        }

        if ("CLOSED".equals(group.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Group is already closed"
            );
        }

        group.setStatus("CLOSED");

        return diningGroupRepository.save(group);
    }


    // Leave a dining group
    public DiningGroup leaveGroup(String groupCode, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        DiningGroup group = diningGroupRepository
                .findByGroupCode(groupCode.toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Dining group not found"
                ));

        // Check whether the user is a member
        boolean isMember = group.getMembers().stream()
                .anyMatch(member ->
                        member.getUserId().equals(user.getId())
                );

        if (!isMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a member of this dining group"
            );
        }

        boolean isHost = group.getHostUserId().equals(user.getId());

        // Remove the user from the group
        group.getMembers().removeIf(member ->
                member.getUserId().equals(user.getId())
        );

        // If no members remain, close the group
        if (group.getMembers().isEmpty()) {
            group.setStatus("CLOSED");
        }
        // If the host leaves, transfer ownership
        else if (isHost) {

            DiningGroup.GroupMember newHost =
                    group.getMembers().get(0);

            group.setHostUserId(newHost.getUserId());
            group.setHostUsername(newHost.getUsername());
        }

        return diningGroupRepository.save(group);
    }



    // Generate unique invitation code
    private String generateGroupCode() {

        String code;

        do {
            code = UUID.randomUUID()
                    .toString()
                    .substring(0, 8)
                    .toUpperCase();

        } while (diningGroupRepository.existsByGroupCode(code));

        return code;
    }
}
