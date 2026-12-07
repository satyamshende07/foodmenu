
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.GroupFoodVote;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface GroupFoodVoteRepository
        extends MongoRepository<GroupFoodVote, String> {

    List<GroupFoodVote> findByGroupCode(String groupCode);

    Optional<GroupFoodVote> findByGroupCodeAndFoodId(
            String groupCode,
            String foodId
    );

    boolean existsByGroupCodeAndFoodId(
            String groupCode,
            String foodId
    );
}
