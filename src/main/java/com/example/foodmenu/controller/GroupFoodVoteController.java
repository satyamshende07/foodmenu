
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.GroupFoodVote;
import com.example.foodmenu.service.GroupFoodVoteService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/dining-groups/{groupCode}/votes")
public class GroupFoodVoteController {

    private final GroupFoodVoteService voteService;

    public GroupFoodVoteController(GroupFoodVoteService voteService) {
        this.voteService = voteService;
    }

    // Propose a food item
    @PostMapping("/propose/{foodId}")
    public ResponseEntity<GroupFoodVote> proposeFood(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            Authentication authentication) {

        GroupFoodVote vote = voteService.proposeFood(
                groupCode,
                foodId,
                authentication.getName()
        );

        return ResponseEntity.ok(vote);
    }

    // Get all food proposals
    @GetMapping
    public ResponseEntity<List<GroupFoodVote>> getGroupVotes(
            @PathVariable String groupCode,
            Authentication authentication) {

        List<GroupFoodVote> votes = voteService.getGroupVotes(
                groupCode,
                authentication.getName()
        );

        return ResponseEntity.ok(votes);
    }

    // Upvote, downvote or remove vote
    @PutMapping("/{foodId}")
    public ResponseEntity<GroupFoodVote> castVote(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            @RequestParam String voteType,
            Authentication authentication) {

        GroupFoodVote vote = voteService.castVote(
                groupCode,
                foodId,
                voteType,
                authentication.getName()
        );

        return ResponseEntity.ok(vote);
    }

    // Delete a food proposal
    @DeleteMapping("/{foodId}")
    public ResponseEntity<String> deleteProposal(
            @PathVariable String groupCode,
            @PathVariable String foodId,
            Authentication authentication) {

        voteService.deleteProposal(
                groupCode,
                foodId,
                authentication.getName()
        );

        return ResponseEntity.ok("Food proposal deleted successfully.");
    }
}
