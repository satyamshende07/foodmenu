
package com.example.foodmenu.controller;

import com.example.foodmenu.entity.DiningGroup;
import com.example.foodmenu.service.DiningGroupService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/dining-groups")
public class DiningGroupController {

    private final DiningGroupService diningGroupService;

    public DiningGroupController(
            DiningGroupService diningGroupService) {

        this.diningGroupService = diningGroupService;
    }

    // Create a dining group
    @PostMapping("/create")
    @ResponseStatus(HttpStatus.CREATED)
    public DiningGroup createGroup(
            Authentication authentication) {

        return diningGroupService.createGroup(
                authentication.getName()
        );
    }

    // Join a dining group
    @PostMapping("/join/{groupCode}")
    public DiningGroup joinGroup(
            @PathVariable String groupCode,
            Authentication authentication) {

        return diningGroupService.joinGroup(
                groupCode,
                authentication.getName()
        );
    }

    // Get group details
    @GetMapping("/{groupCode}")
    public DiningGroup getGroup(
            @PathVariable String groupCode,
            Authentication authentication) {

        return diningGroupService.getGroup(
                groupCode,
                authentication.getName()
        );
    }

    // Close a dining group
    @PutMapping("/{groupCode}/close")
    public DiningGroup closeGroup(
            @PathVariable String groupCode,
            Authentication authentication) {

        return diningGroupService.closeGroup(
                groupCode,
                authentication.getName()
        );
    }


    // Leave a dining group
    @PostMapping("/{groupCode}/leave")
    public DiningGroup leaveGroup(
            @PathVariable String groupCode,
            Authentication authentication) {

        return diningGroupService.leaveGroup(
                groupCode,
                authentication.getName()
        );
    }

}

