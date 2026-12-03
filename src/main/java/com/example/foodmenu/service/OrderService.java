
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Order;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.example.foodmenu.dto.OrderTrackingDTO;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;

    public OrderService(
            OrderRepository orderRepository,
            UserRepository userRepository) {
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
    }

    public Order placeOrder(Order order, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        order.setUserId(user.getId());
        order.setOrderStatus("PENDING");
        order.setOrderDate(LocalDateTime.now());

        return orderRepository.save(order);
    }

    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }

    public List<Order> getMyOrders(String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        return orderRepository.findByUserId(user.getId());
    }

    // Get tracking details for a specific order
    public OrderTrackingDTO trackOrder(String orderId, String username) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Verify order ownership
        if (!order.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot track another user's order"
            );
        }

        return new OrderTrackingDTO(
                order.getId(),
                order.getOrderStatus(),
                order.getOrderDate(),
                order.getTotalAmount()
        );
    }


    public Order cancelOrder(String orderId, String username) {

        // Find the logged-in customer
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        // Find the requested order
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        // Verify order ownership
        if (!order.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot cancel another user's order"
            );
        }

        // Allow cancellation only for pending or confirmed orders
        if (!Set.of("PENDING", "CONFIRMED")
                .contains(order.getOrderStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This order can no longer be c\n" +
                            "package com.example.foodmenu.service;\n" +
                            "\n" +
                            "import com.example.foodmenu.entity.Order;\n" +
                            "import com.example.foodmenu.entity.User;\n" +
                            "import com.example.foodmenu.repository.OrderRepository;\n" +
                            "import com.example.foodmenu.repository.UserRepository;\n" +
                            "import org.springframework.http.HttpStatus;\n" +
                            "import org.springframework.stereotype.Service;\n" +
                            "import org.springframework.web.server.ResponseStatusException;\n" +
                            "\n" +
                            "import java.time.LocalDateTime;\n" +
                            "import java.util.List;\n" +
                            "import java.util.Set;\n" +
                            "\n" +
                            "@Service\n" +
                            "public class OrderService {\n" +
                            "\n" +
                            "    private final OrderRepository orderRepository;\n" +
                            "    private final UserRepository userRepository;\n" +
                            "\n" +
                            "    public OrderService(\n" +
                            "            OrderRepository orderRepository,\n" +
                            "            UserRepository userRepository) {\n" +
                            "        this.orderRepository = orderRepository;\n" +
                            "        this.userRepository = userRepository;\n" +
                            "    }\n" +
                            "\n" +
                            "    public Order placeOrder(Order order, String username) {\n" +
                            "\n" +
                            "        User user = userRepository.findByUsername(username)\n" +
                            "                .orElseThrow(() -> new ResponseStatusException(\n" +
                            "                        HttpStatus.NOT_FOUND,\n" +
                            "                        \"User not found\"\n" +
                            "                ));\n" +
                            "\n" +
                            "        order.setUserId(user.getId());\n" +
                            "        order.setOrderStatus(\"PENDING\");\n" +
                            "        order.setOrderDate(LocalDateTime.now());\n" +
                            "\n" +
                            "        return orderRepository.save(order);\n" +
                            "    }\n" +
                            "\n" +
                            "    public List<Order> getAllOrders() {\n" +
                            "        return orderRepository.findAll();\n" +
                            "    }\n" +
                            "\n" +
                            "    public List<Order> getMyOrders(String username) {\n" +
                            "\n" +
                            "        User user = userRepository.findByUsername(username)\n" +
                            "                .orElseThrow(() -> new ResponseStatusException(\n" +
                            "                        HttpStatus.NOT_FOUND,\n" +
                            "                        \"User not found\"\n" +
                            "                ));\n" +
                            "\n" +
                            "        return orderRepository.findByUserId(user.getId());\n" +
                            "    }\n" +
                            "\n" +
                            "\n" +
                            "    public Order cancelOrder(String orderId, String username) {\n" +
                            "\n" +
                            "        // Find the logged-in customer\n" +
                            "        User user = userRepository.findByUsername(username)\n" +
                            "                .orElseThrow(() -> new ResponseStatusException(\n" +
                            "                        HttpStatus.NOT_FOUND,\n" +
                            "                        \"User not found\"\n" +
                            "                ));\n" +
                            "\n" +
                            "        // Find the requested order\n" +
                            "        Order order = orderRepository.findById(orderId)\n" +
                            "                .orElseThrow(() -> new ResponseStatusException(\n" +
                            "                        HttpStatus.NOT_FOUND,\n" +
                            "                        \"Order not found\"\n" +
                            "                ));\n" +
                            "\n" +
                            "        // Verify order ownership\n" +
                            "        if (!order.getUserId().equals(user.getId())) {\n" +
                            "            throw new ResponseStatusException(\n" +
                            "                    HttpStatus.FORBIDDEN,\n" +
                            "                    \"You cannot cancel another user's order\"\n" +
                            "            );\n" +
                            "        }\n" +
                            "\n" +
                            "        // Allow cancellation only for pending or confirmed orders\n" +
                            "        if (!Set.of(\"PENDING\", \"CONFIRMED\")\n" +
                            "                .contains(order.getOrderStatus())) {\n" +
                            "\n" +
                            "            throw new ResponseStatusException(\n" +
                            "                    HttpStatus.BAD_REQUEST,\n" +
                            "                    \"This order can no longer be cancelled\"\n" +
                            "            );\n" +
                            "        }\n" +
                            "\n" +
                            "        order.setOrderStatus(\"CANCELLED\");\n" +
                            "\n" +
                            "        return orderRepository.save(order);\n" +
                            "    }\n" +
                            "\n" +
                            "\n" +
                            "\n" +
                            "    public Order updateOrderStatus(String id, String status) {\n" +
                            "\n" +
                            "        Set<String> validStatuses = Set.of(\n" +
                            "                \"PENDING\",\n" +
                            "                \"CONFIRMED\",\n" +
                            "                \"PREPARING\",\n" +
                            "                \"OUT_FOR_DELIVERY\",\n" +
                            "                \"DELIVERED\",\n" +
                            "                \"CANCELLED\"\n" +
                            "        );\n" +
                            "\n" +
                            "        if (!validStatuses.contains(status)) {\n" +
                            "            throw new ResponseStatusException(\n" +
                            "                    HttpStatus.BAD_REQUEST,\n" +
                            "                    \"Invalid order status\"\n" +
                            "            );\n" +
                            "        }\n" +
                            "\n" +
                            "        Order order = orderRepository.findById(id)\n" +
                            "                .orElseThrow(() -> new ResponseStatusException(\n" +
                            "                        HttpStatus.NOT_FOUND,\n" +
                            "                        \"Order not found\"\n" +
                            "                ));\n" +
                            "\n" +
                            "        order.setOrderStatus(status);\n" +
                            "\n" +
                            "        return orderRepository.save(order);\n" +
                            "    }\n" +
                            "}\nancelled"
            );
        }

        order.setOrderStatus("CANCELLED");

        return orderRepository.save(order);
    }



    public Order updateOrderStatus(String id, String status) {

        Set<String> validStatuses = Set.of(
                "PENDING",
                "CONFIRMED",
                "PREPARING",
                "OUT_FOR_DELIVERY",
                "DELIVERED",
                "CANCELLED"
        );

        if (!validStatuses.contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid order status"
            );
        }

        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        order.setOrderStatus(status);

        return orderRepository.save(order);
    }
}
