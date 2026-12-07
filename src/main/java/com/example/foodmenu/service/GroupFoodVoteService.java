
package com.example.foodmenu.service;

import com.example.foodmenu.entity.DiningGroup;
import com.example.foodmenu.entity.Food;
import com.example.foodmenu.entity.GroupFoodVote;
import com.example.foodmenu.entity.User;

import com.example.foodmenu.repository.DiningGroupRepository;
import com.example.foodmenu.repository.FoodRepository;
import com.example.foodmenu.repository.GroupFoodVoteRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class GroupFoodVoteService {

    private final GroupFoodVoteRepository voteRepository;
    private final DiningGroupRepository diningGroupRepository;
    private final FoodRepository foodRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public GroupFoodVoteService(
            GroupFoodVoteRepository voteRepository,
            DiningGroupRepository diningGroupRepository,
            FoodRepository foodRepository,
            UserRepository userRepository,
            SimpMessagingTemplate messagingTemplate) {

        this.voteRepository = voteRepository;
        this.diningGroupRepository = diningGroupRepository;
        this.foodRepository = foodRepository;
        this.userRepository = userRepository;
        this.messagingTemplate = messagingTemplate;
    }

    // Propose a food item
    public GroupFoodVote proposeFood(
            String groupCode,
            String foodId,
            String username) {

        User user = findUser(username);
        DiningGroup group = findGroup(groupCode);

        validateMembership(group, user);
        validateGroupOpen(group);

        if (voteRepository.existsByGroupCodeAndFoodId(
                groupCode.toUpperCase(), foodId)) {
            throw new RuntimeException(
                    "This food has already been proposed in this group.");
        }

        Food food = foodRepository.findById(foodId)
                .orElseThrow(() ->
                        new RuntimeException("Food not found."));

        GroupFoodVote vote = new GroupFoodVote();

        vote.setGroupCode(groupCode.toUpperCase());
        vote.setFoodId(foodId);
        vote.setFoodName(food.getName());
        vote.setPrice(food.getPrice());
        vote.setProposedByUserId(user.getId());
        vote.setProposedByUsername(user.getUsername());
        vote.setUpvotedByUserIds(new ArrayList<>());
        vote.setDownvotedByUserIds(new ArrayList<>());
        vote.setCreatedAt(LocalDateTime.now());

        return saveAndBroadcast(vote);
    }

    // Get all proposed foods
    public List<GroupFoodVote> getGroupVotes(
            String groupCode,
            String username) {

        User user = findUser(username);
        DiningGroup group = findGroup(groupCode);

        validateMembership(group, user);

        return voteRepository.findByGroupCode(
                groupCode.toUpperCase());
    }

    // Upvote or downvote a food item
    public GroupFoodVote castVote(
            String groupCode,
            String foodId,
            String voteType,
            String username) {

        User user = findUser(username);
        DiningGroup group = findGroup(groupCode);

        validateMembership(group, user);
        validateGroupOpen(group);

        GroupFoodVote vote = voteRepository
                .findByGroupCodeAndFoodId(
                        groupCode.toUpperCase(), foodId)
                .orElseThrow(() ->
                        new RuntimeException("Food proposal not found."));

        vote.getUpvotedByUserIds().remove(user.getId());
        vote.getDownvotedByUserIds().remove(user.getId());

        if ("UP".equalsIgnoreCase(voteType)) {
            vote.getUpvotedByUserIds().add(user.getId());
        } else if ("DOWN".equalsIgnoreCase(voteType)) {
            vote.getDownvotedByUserIds().add(user.getId());
        } else if (!"NONE".equalsIgnoreCase(voteType)) {
            throw new RuntimeException(
                    "Invalid vote type. Use UP, DOWN or NONE.");
        }

        return saveAndBroadcast(vote);
    }

    // Delete a food proposal
    public void deleteProposal(
            String groupCode,
            String foodId,
            String username) {

        User user = findUser(username);
        DiningGroup group = findGroup(groupCode);

        validateMembership(group, user);
        validateGroupOpen(group);

        GroupFoodVote vote = voteRepository
                .findByGroupCodeAndFoodId(
                        groupCode.toUpperCase(), foodId)
                .orElseThrow(() ->
                        new RuntimeException("Food proposal not found."));

        if (!vote.getProposedByUserId().equals(user.getId())
                && !group.getHostUserId().equals(user.getId())) {
            throw new RuntimeException(
                    "Only the proposer or group host can delete this proposal.");
        }

        voteRepository.delete(vote);

        messagingTemplate.convertAndSend(
                "/topic/groups/" + groupCode.toUpperCase() + "/votes",
                voteRepository.findByGroupCode(groupCode.toUpperCase())
        );
    }

    private GroupFoodVote saveAndBroadcast(GroupFoodVote vote) {

        GroupFoodVote savedVote = voteRepository.save(vote);

        messagingTemplate.convertAndSend(
                "/topic/groups/" + savedVote.getGroupCode() + "/votes",
                voteRepository.findByGroupCode(savedVote.getGroupCode())
        );

        return savedVote;
    }

    private User findUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new RuntimeException("User not found."));
    }

    private DiningGroup findGroup(String groupCode) {
        return diningGroupRepository
                .findByGroupCode(groupCode.toUpperCase())
                .orElseThrow(() ->
                        new RuntimeException("Group not found."));
    }

    private void validateMembership(DiningGroup group, User user) {

        boolean isMember = group.getMembers().stream()
                .anyMatch(member ->
                        member.getUserId().equals(user.getId()));

        if (!isMember) {
            throw new RuntimeException(
                    "You are not a member of this group.");
        }
    }

    private void validateGroupOpen(DiningGroup group) {

        if (!"OPEN".equalsIgnoreCase(group.getStatus())) {
            throw new RuntimeException("This group is closed.");
        }
    }
}
